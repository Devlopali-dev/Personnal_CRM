'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const SimulateSchema = z.object({
  type: z.string().trim().min(1, 'Type de tâche requis'),
  status: z.enum(['PENDING', 'SUCCESS', 'FAILED']),
  lastError: z.string().trim().optional(),
});

export type TaskFormState = {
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

export async function simulateTask(
  _prev: TaskFormState | undefined,
  formData: FormData,
): Promise<TaskFormState> {
  const user = await requirePermission('automation.write');

  const payload = parsePayload(formData);
  if (payload === undefined && ((formData.get('payload') as string) ?? '').trim()) {
    return { formError: 'Payload JSON invalide (objet attendu).' };
  }

  const parsed = SimulateSchema.safeParse({
    type: formData.get('type'),
    status: formData.get('status'),
    lastError: formData.get('lastError') || undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const status = parsed.data.status;
  const task = await prisma.task.create({
    data: {
      type: parsed.data.type,
      payload: payload ?? Prisma.JsonNull,
      status,
      attempts: status === 'PENDING' ? 0 : 1,
      lastError: status === 'FAILED'
        ? (parsed.data.lastError ?? 'Traitement interrompu (simulation)')
        : null,
      createdById: user.id,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'Task',
    entityId: task.id,
    newValues: { type: task.type, status: task.status },
  });

  revalidatePath('/automations/tasks');
  redirect(`/automations/tasks/${task.id}`);
}

export async function retryTask(formData: FormData) {
  await requirePermission('automation.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) return;
  if (task.status !== 'FAILED' && task.status !== 'GIVEN_UP') return;

  await prisma.task.update({
    where: { id },
    data: {
      status: 'PENDING',
      attempts: 0,
      lastError: null,
      nextRunAt: null,
    },
  });

  await logAudit({
    action: 'update',
    entityType: 'Task',
    entityId: id,
    oldValues: { status: task.status, lastError: task.lastError },
    newValues: { status: 'PENDING', lastError: null },
  });

  revalidatePath('/automations/tasks');
  revalidatePath(`/automations/tasks/${id}`);
}

export async function deleteTask(formData: FormData) {
  await requirePermission('automation.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.task.findUnique({ where: { id } });

  await prisma.task.delete({ where: { id } });

  await logAudit({
    action: 'delete',
    entityType: 'Task',
    entityId: id,
    oldValues: previous
      ? { type: previous.type, status: previous.status }
      : undefined,
  });

  revalidatePath('/automations/tasks');
  redirect('/automations/tasks');
}
