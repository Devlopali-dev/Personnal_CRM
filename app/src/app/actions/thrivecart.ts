'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { config } from '@/lib/config';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import {
  applyOrder,
  applyRefund,
  fetchThriveCartTransactions,
  normalizeOrderStatus,
  searchStudentsByQuery,
  toCents,
  type ThriveCartDb,
  type ThriveCartTransaction,
} from '@/lib/thrivecart-core';

const db = prisma as unknown as ThriveCartDb;

async function ensureIntegration(): Promise<string> {
  const existing = await prisma.externalIntegration.findFirst({
    where: { provider: 'thrivecart' },
  });
  if (existing) {
    if (!existing.isEnabled) {
      await prisma.externalIntegration.update({
        where: { id: existing.id },
        data: { isEnabled: true, config: { accountId: config.thrivecartAccountId } },
      });
    }
    return existing.id;
  }
  const integration = await prisma.externalIntegration.create({
    data: {
      provider: 'thrivecart',
      name: 'ThriveCart',
      isEnabled: true,
      config: { accountId: config.thrivecartAccountId },
    },
  });
  return integration.id;
}

/** Journalise un événement de synchronisation (idempotent par externalEventId). */
async function recordSyncEvent(input: {
  integrationId: string;
  externalEventId: string;
  type: string;
  payload: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.externalEvent.create({
      data: {
        integrationId: input.integrationId,
        externalEventId: input.externalEventId,
        type: input.type,
        status: 'PROCESSED',
        payload: input.payload as Prisma.InputJsonValue,
        processedAt: new Date(),
      },
    });
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') return;
    throw err;
  }
}

function transactionToPayload(tx: ThriveCartTransaction): {
  kind: 'order' | 'refund';
  eventId: string;
  payload: Record<string, unknown>;
} {
  const isRefund = String(tx.transaction_type ?? '').toLowerCase() === 'refund';
  const status = normalizeOrderStatus(tx.status);
  const refunding = isRefund || status === 'REFUNDED' || status === 'PARTIALLY_REFUNDED';
  const eventId = `sync:${tx.order_id}`;

  if (refunding) {
    return {
      kind: 'refund',
      eventId,
      payload: {
        kind: 'refund',
        eventId,
        refund: {
          orderId: tx.order_id,
          amountCents: toCents(tx.amount) ?? 0,
          refundedAt: tx.date ? new Date(tx.date) : new Date(),
          externalId: `sync:${tx.order_id}:${tx.date ?? 'now'}`,
          reason: undefined,
        },
      },
    };
  }

  return {
    kind: 'order',
    eventId,
    payload: {
      kind: 'order',
      eventId,
      order: {
        externalId: tx.order_id,
        email: tx.customer_email,
        firstName: tx.customer_first_name,
        lastName: tx.customer_last_name,
        productExternalId: tx.item_id,
        productName: tx.item_name,
        amountCents: toCents(tx.amount) ?? 0,
        currency: tx.currency ?? 'EUR',
        status,
        processor: tx.processor,
        reference: tx.reference,
        orderedAt: tx.date ? new Date(tx.date) : undefined,
      },
    },
  };
}

export async function syncThriveCart(): Promise<{
  ok: boolean;
  error?: string;
  applied: number;
}> {
  await requirePermission('automation.write');

  if (!config.thrivecartApiKey) {
    return { ok: false, error: 'Clé API ThriveCart non configurée.', applied: 0 };
  }

  const integrationId = await ensureIntegration();
  let applied = 0;
  let page = 1;
  const perPage = 25;

  try {
    for (;;) {
      const { transactions, meta } = await fetchThriveCartTransactions(config.thrivecartApiKey, {
        page,
        perPage,
      });

      for (const tx of transactions) {
        const { kind, eventId, payload } = transactionToPayload(tx);
        try {
          if (kind === 'order') {
            await applyOrder(db, payload.order as never);
          } else {
            await applyRefund(db, payload.refund as never);
          }
          await recordSyncEvent({ integrationId, externalEventId: eventId, type: 'thrivecart.sync', payload });
          applied += 1;
        } catch (err) {
          await prisma.externalEvent.create({
            data: {
              integrationId,
              externalEventId: eventId,
              type: 'thrivecart.sync',
              status: 'FAILED',
              payload: payload as Prisma.InputJsonValue,
              error: err instanceof Error ? err.message : String(err),
            },
          }).catch(() => undefined);
        }
      }

      if (transactions.length === 0 || page * perPage >= meta.total) break;
      page += 1;
    }

    await prisma.externalIntegration.update({
      where: { id: integrationId },
      data: { lastSyncAt: new Date() },
    });
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      applied,
    };
  }

  revalidatePath('/billing/orders');
  return { ok: true, applied };
}

const LinkOrderSchema = z.object({
  orderId: z.string().min(1),
  studentId: z.string().min(1),
});

export type LinkOrderFormState = { formError?: string; success?: boolean };

export async function linkOrderStudent(
  _prev: LinkOrderFormState | undefined,
  formData: FormData,
): Promise<LinkOrderFormState> {
  await requirePermission('billing.write');

  const parsed = LinkOrderSchema.safeParse({
    orderId: formData.get('orderId'),
    studentId: formData.get('studentId'),
  });
  if (!parsed.success) return { formError: 'Identifiant invalide.' };

  const { orderId, studentId } = parsed.data;
  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { formError: 'Commande introuvable.' };

  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) return { formError: 'Étudiant introuvable.' };

  await prisma.order.update({ where: { id: orderId }, data: { studentId } });

  await logAudit({
    action: 'link',
    entityType: 'Order',
    entityId: orderId,
    studentId,
    oldValues: { studentId: order.studentId ?? undefined },
    newValues: { studentId, externalId: order.externalId },
  });

  revalidatePath(`/billing/orders/${orderId}`);
  return { success: true };
}

export type StudentSearchResult = {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
};

export async function searchStudents(
  query: string,
  limit = 10,
): Promise<StudentSearchResult[]> {
  const rows = await searchStudentsByQuery(db, query, limit);
  return rows.map((r) => ({
    id: r.id as string,
    firstName: r.firstName as string,
    lastName: r.lastName as string,
    email: (r.email as string | null) ?? null,
  }));
}
