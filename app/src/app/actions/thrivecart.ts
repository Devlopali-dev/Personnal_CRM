'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { getSetting } from '@/lib/settings';
import { logAudit } from '@/lib/audit';
import {
  applyOrder,
  applyRefund,
  fetchThriveCartTransactions,
  searchStudentsByQuery,
  transactionToPayload,
  type ThriveCartDb,
} from '@/lib/thrivecart-core';

const db = prisma as unknown as ThriveCartDb;

async function ensureIntegration(): Promise<string> {
  const accountId = await getSetting('THRIVECART_ACCOUNT_ID');
  const existing = await prisma.externalIntegration.findFirst({
    where: { provider: 'thrivecart' },
  });
  if (existing) {
    if (!existing.isEnabled) {
      await prisma.externalIntegration.update({
        where: { id: existing.id },
        data: { isEnabled: true, config: { accountId } },
      });
    }
    return existing.id;
  }
  const integration = await prisma.externalIntegration.create({
    data: {
      provider: 'thrivecart',
      name: 'ThriveCart',
      isEnabled: true,
      config: { accountId },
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

export async function syncThriveCart(): Promise<{
  ok: boolean;
  error?: string;
  applied: number;
}> {
  await requirePermission('automation.write');

  const apiKey = await getSetting('THRIVECART_API_KEY');
  if (!apiKey) {
    return { ok: false, error: 'Clé API ThriveCart non configurée.', applied: 0 };
  }

  const integrationId = await ensureIntegration();
  let applied = 0;
  let page = 1;
  const perPage = 25;

  try {
    for (;;) {
      const { transactions, meta } = await fetchThriveCartTransactions(apiKey, {
        page,
        perPage,
      });

      for (const tx of transactions) {
        const { eventId, payload } = transactionToPayload(tx);
        try {
          if (payload.kind === 'order') {
            await applyOrder(db, payload.order);
          } else {
            await applyRefund(db, payload.refund);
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

const CreateStudentForOrderSchema = z.object({
  orderId: z.string().min(1),
  firstName: z.string().trim().min(1, 'Prénom requis'),
  lastName: z.string().trim().min(1, 'Nom requis'),
  email: z.string().email('Email invalide').trim().toLowerCase().optional().or(z.literal('')),
});

export type CreateStudentForOrderFormState = { formError?: string; success?: boolean };

export async function createStudentForOrder(
  _prev: CreateStudentForOrderFormState | undefined,
  formData: FormData,
): Promise<CreateStudentForOrderFormState> {
  await requirePermission('student.write');
  await requirePermission('billing.write');

  const parsed = CreateStudentForOrderSchema.safeParse({
    orderId: formData.get('orderId'),
    firstName: formData.get('firstName'),
    lastName: formData.get('lastName'),
    email: formData.get('email'),
  });
  if (!parsed.success) {
    return { formError: parsed.error.issues[0]?.message ?? 'Formulaire invalide.' };
  }

  const { orderId, firstName, lastName } = parsed.data;
  const email = parsed.data.email || null;

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) return { formError: 'Commande introuvable.' };

  if (email) {
    const existing = await prisma.student.findFirst({
      where: { email: { equals: email, mode: 'insensitive' }, isArchived: false },
    });
    if (existing) {
      return {
        formError: `Un étudiant existe déjà avec cet email : ${existing.lastName} ${existing.firstName}. Utilisez la recherche pour le lier.`,
      };
    }
  }

  const student = await prisma.student.create({
    data: { firstName, lastName, email },
  });

  await logAudit({
    action: 'create',
    entityType: 'Student',
    entityId: student.id,
    studentId: student.id,
    newValues: {
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
    },
  });

  await prisma.order.update({ where: { id: orderId }, data: { studentId: student.id } });

  await logAudit({
    action: 'link',
    entityType: 'Order',
    entityId: orderId,
    studentId: student.id,
    oldValues: { studentId: order.studentId ?? undefined },
    newValues: { studentId: student.id, externalId: order.externalId },
  });

  revalidatePath(`/billing/orders/${orderId}`);
  revalidatePath('/billing/orders');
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
