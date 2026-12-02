import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getSetting } from '@/lib/settings';
import { enqueueTask } from '@/lib/transverse';
import {
  asString,
  parseFormWebhook,
  parseGranularWebhook,
  verifyThriveCartSecret,
} from '@/lib/thrivecart-core';

/**
 * Journalise un événement externe de façon idempotente.
 * Renvoie false si l'événement existe déjà (contrainte unique).
 */
async function recordEvent(input: {
  integrationId: string;
  externalEventId: string;
  type: string;
  status: 'RECEIVED' | 'PROCESSED' | 'FAILED' | 'SKIPPED';
  payload: Record<string, unknown>;
}): Promise<boolean> {
  try {
    await prisma.externalEvent.create({
      data: {
        integrationId: input.integrationId,
        externalEventId: input.externalEventId,
        type: input.type,
        status: input.status,
        payload: input.payload as Prisma.InputJsonValue,
      },
    });
    return true;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return false;
    throw err;
  }
}

function toObject(form: URLSearchParams): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [key, value] of form.entries()) {
    obj[key] = value;
  }
  return obj;
}

export async function POST(request: NextRequest) {
  const webhookSecret = await getSetting('THRIVECART_WEBHOOK_SECRET');
  if (!webhookSecret) {
    return NextResponse.json({ error: 'Webhook ThriveCart non configuré.' }, { status: 400 });
  }

  const integration = await prisma.externalIntegration.findFirst({
    where: { provider: 'thrivecart', isEnabled: true },
  });
  if (!integration) return NextResponse.json({ ok: true });

  const contentType = request.headers.get('content-type') ?? '';

  // --- JSON granulaire (Event Subscription API) -------------------------
  // Les événements portent `thrivecart_secret` (même secret word que le
  // webhook form-encoded) → vérification possible. `webhook_id` sert de clé
  // d'idempotence (stable sur retries). Les événements non commande
  // (cart_abandoned, affiliés) sont journalisés SKIPPED.
  if (contentType.includes('application/json')) {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Payload JSON invalide.' }, { status: 400 });
    }

    if (!verifyThriveCartSecret(asString(body.thrivecart_secret) ?? null, webhookSecret)) {
      return NextResponse.json({ error: 'Signature invalide.' }, { status: 401 });
    }

    const parsed = parseGranularWebhook(body);

    if (!parsed.payload) {
      await recordEvent({
        integrationId: integration.id,
        externalEventId: parsed.externalEventId,
        type: `thrivecart.${parsed.event}`,
        status: parsed.incomplete ? 'RECEIVED' : 'SKIPPED',
        payload: body,
      });

      // Événement commande/refund incomplet (order_id connu, champs manquants)
      // → rafraîchissement via l'API REST pour récupérer les données autoritatives.
      if (parsed.incomplete) {
        const nested = body.order as Record<string, unknown> | undefined;
        const nestedData = body.data as Record<string, unknown> | undefined;
        const rawOrderId = asString(body.order_id) ?? asString(nested?.id) ?? asString(nestedData?.order_id);
        if (rawOrderId) {
          await enqueueTask({
            type: 'thrivecart.order.refresh',
            payload: {
              integrationId: integration.id,
              externalEventId: parsed.externalEventId,
              orderId: rawOrderId,
              transactionType: parsed.event.startsWith('order_refund') ? 'refund' : undefined,
            },
          });
        }
      }
      return NextResponse.json({ ok: true });
    }

    const externalEventId = parsed.externalEventId;
    await recordEvent({
      integrationId: integration.id,
      externalEventId,
      type: `thrivecart.${parsed.event}`,
      status: 'RECEIVED',
      payload: body,
    });

    await enqueueTask({
      type: 'thrivecart.order.sync',
      payload: { integrationId: integration.id, externalEventId, ...parsed.payload },
    });

    return NextResponse.json({ ok: true });
  }

  // --- Webhook catch-all (form-encoded) ----------------------------------
  let form: URLSearchParams;
  try {
    const raw = await request.text();
    form = new URLSearchParams(raw);
  } catch {
    return NextResponse.json({ error: 'Payload invalide.' }, { status: 400 });
  }

  if (!verifyThriveCartSecret(form.get('thrivecart_secret'), webhookSecret)) {
    return NextResponse.json({ error: 'Signature invalide.' }, { status: 401 });
  }

  const body = toObject(form);
  const parsed = parseFormWebhook(body);

  if (!parsed) {
    const eventId = body.event_id ?? `webhook:${crypto.randomUUID()}`;
    await recordEvent({
      integrationId: integration.id,
      externalEventId: eventId,
      type: 'thrivecart.webhook',
      status: 'RECEIVED',
      payload: body,
    });
    return NextResponse.json({ ok: true });
  }

  const orderId = parsed.kind === 'order' ? parsed.order.externalId : parsed.refund.orderId;
  const externalEventId = parsed.eventId ?? `order:${orderId}`;

  await recordEvent({
    integrationId: integration.id,
    externalEventId,
    type: parsed.kind === 'order' ? 'thrivecart.order' : 'thrivecart.refund',
    status: 'RECEIVED',
    payload: body,
  });

  await enqueueTask({
    type: 'thrivecart.order.sync',
    payload: { integrationId: integration.id, externalEventId, ...parsed },
  });

  return NextResponse.json({ ok: true });
}
