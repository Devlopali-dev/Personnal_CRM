import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { config } from '@/lib/config';
import { enqueueTask } from '@/lib/transverse';
import {
  parseFormWebhook,
  parseGranularEvent,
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
  if (!config.thrivecartWebhookSecret) {
    return NextResponse.json({ error: 'Webhook ThriveCart non configuré.' }, { status: 400 });
  }

  const integration = await prisma.externalIntegration.findFirst({
    where: { provider: 'thrivecart', isEnabled: true },
  });
  if (!integration) return NextResponse.json({ ok: true });

  const contentType = request.headers.get('content-type') ?? '';

  // --- JSON granulaire (Event Subscription API) -------------------------
  // Aucune signature n'étant vérifiable, l'événement est journalisé SKIPPED.
  if (contentType.includes('application/json')) {
    let body: Record<string, unknown>;
    try {
      body = (await request.json()) as Record<string, unknown>;
    } catch {
      return NextResponse.json({ error: 'Payload JSON invalide.' }, { status: 400 });
    }

    const parsed = parseGranularEvent(body);
    const eventId = parsed.eventId ?? `granular:${crypto.randomUUID()}`;
    await recordEvent({
      integrationId: integration.id,
      externalEventId: eventId,
      type: `thrivecart.${parsed.event ?? 'event'}`,
      status: 'SKIPPED',
      payload: body,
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

  if (!verifyThriveCartSecret(form.get('thrivecart_secret'), config.thrivecartWebhookSecret)) {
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
