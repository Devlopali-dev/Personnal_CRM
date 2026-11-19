'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const SimulateSchema = z.object({
  eventType: z.string().trim().min(1, 'Type d’événement requis'),
  targetUrl: z.string().trim().url('URL cible invalide'),
  status: z.enum(['PENDING', 'SUCCESS', 'FAILED']),
  lastError: z.string().trim().optional(),
});

export type WebhookDeliveryFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function parsePayload(formData: FormData): Prisma.InputJsonValue | undefined {
  const raw = formData.get('payload');
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object') {
      return undefined;
    }
    return parsed as Prisma.InputJsonValue;
  } catch {
    return undefined;
  }
}

export async function simulateWebhookDelivery(
  _prev: WebhookDeliveryFormState | undefined,
  formData: FormData,
): Promise<WebhookDeliveryFormState> {
  await requirePermission('automation.write');

  const payload = parsePayload(formData);
  if (payload === undefined && ((formData.get('payload') as string) ?? '').trim()) {
    return { formError: 'Payload JSON invalide (objet attendu).' };
  }

  const parsed = SimulateSchema.safeParse({
    eventType: formData.get('eventType'),
    targetUrl: formData.get('targetUrl'),
    status: formData.get('status'),
    lastError: formData.get('lastError') || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const status = parsed.data.status;
  const now = new Date();
  const delivery = await prisma.webhookDelivery.create({
    data: {
      eventType: parsed.data.eventType,
      targetUrl: parsed.data.targetUrl,
      payload: payload ?? Prisma.JsonNull,
      status,
      attempts: status === 'PENDING' ? 0 : 1,
      lastError: status === 'FAILED'
        ? (parsed.data.lastError ?? 'Connexion refusée (simulation)')
        : null,
      deliveredAt: status === 'SUCCESS' ? now : null,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'WebhookDelivery',
    entityId: delivery.id,
    newValues: {
      eventType: delivery.eventType,
      targetUrl: delivery.targetUrl,
      status: delivery.status,
    },
  });

  revalidatePath('/automations/deliveries');
  redirect(`/automations/deliveries/${delivery.id}`);
}

export async function retryWebhookDelivery(formData: FormData) {
  await requirePermission('automation.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const delivery = await prisma.webhookDelivery.findUnique({ where: { id } });
  if (!delivery) return;
  if (delivery.status !== 'FAILED' && delivery.status !== 'GIVEN_UP') return;

  await prisma.webhookDelivery.update({
    where: { id },
    data: {
      status: 'PENDING',
      attempts: 0,
      lastError: null,
      deliveredAt: null,
    },
  });

  await logAudit({
    action: 'update',
    entityType: 'WebhookDelivery',
    entityId: id,
    oldValues: {
      status: delivery.status,
      lastError: delivery.lastError,
    },
    newValues: { status: 'PENDING', lastError: null },
  });

  revalidatePath('/automations/deliveries');
  revalidatePath(`/automations/deliveries/${id}`);
}

export async function deleteWebhookDelivery(formData: FormData) {
  await requirePermission('automation.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.webhookDelivery.findUnique({ where: { id } });

  await prisma.webhookDelivery.delete({ where: { id } });

  await logAudit({
    action: 'delete',
    entityType: 'WebhookDelivery',
    entityId: id,
    oldValues: previous
      ? { eventType: previous.eventType, targetUrl: previous.targetUrl, status: previous.status }
      : undefined,
  });

  revalidatePath('/automations/deliveries');
  redirect('/automations/deliveries');
}
