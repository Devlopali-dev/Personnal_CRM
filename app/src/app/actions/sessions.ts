'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const SessionSchema = z
  .object({
    trainingId: z.string().trim().min(1, 'Formation requise'),
    name: z.string().trim().optional(),
    startDate: z.coerce.date(),
    endDate: z.coerce.date(),
    capacity: z.coerce.number().int().min(1, 'Capacité minimale : 1').max(10000),
    status: z.enum(['PREPARATION', 'OPEN', 'FULL', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
    notes: z.string().trim().optional(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: 'La date de fin doit être postérieure à la date de début',
    path: ['endDate'],
  });

export type SessionFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function createSession(
  _prev: SessionFormState | undefined,
  formData: FormData,
): Promise<SessionFormState> {
  await requirePermission('session.write');

  const parsed = SessionSchema.safeParse({
    trainingId: formData.get('trainingId'),
    name: formData.get('name'),
    startDate: formData.get('startDate'),
    endDate: formData.get('endDate'),
    capacity: formData.get('capacity'),
    status: formData.get('status'),
    notes: formData.get('notes'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const session = await prisma.trainingSession.create({
    data: {
      trainingId: parsed.data.trainingId,
      name: parsed.data.name || null,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      capacity: parsed.data.capacity,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'TrainingSession',
    entityId: session.id,
    newValues: {
      name: session.name,
      trainingId: session.trainingId,
      status: session.status,
    },
  });

  revalidatePath('/sessions');
  redirect(`/sessions/${session.id}`);
}

export async function updateSession(
  _prev: SessionFormState | undefined,
  formData: FormData,
): Promise<SessionFormState> {
  await requirePermission('session.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = SessionSchema.safeParse({
    trainingId: formData.get('trainingId'),
    name: formData.get('name'),
    startDate: formData.get('startDate'),
    endDate: formData.get('endDate'),
    capacity: formData.get('capacity'),
    status: formData.get('status'),
    notes: formData.get('notes'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.trainingSession.findUnique({ where: { id } });

  await prisma.trainingSession.update({
    where: { id },
    data: {
      trainingId: parsed.data.trainingId,
      name: parsed.data.name || null,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate,
      capacity: parsed.data.capacity,
      status: parsed.data.status,
      notes: parsed.data.notes || null,
    },
  });

  await logAudit({
    action: 'update',
    entityType: 'TrainingSession',
    entityId: id,
    oldValues: previous ? { name: previous.name, status: previous.status } : undefined,
    newValues: { name: parsed.data.name, status: parsed.data.status },
  });

  revalidatePath('/sessions');
  revalidatePath(`/sessions/${id}`);
  redirect(`/sessions/${id}`);
}

export async function cancelSession(formData: FormData) {
  await requirePermission('session.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.trainingSession.update({
    where: { id },
    data: { status: 'CANCELLED' },
  });

  await logAudit({
    action: 'cancel',
    entityType: 'TrainingSession',
    entityId: id,
    oldValues: { status: 'ACTIVE' },
    newValues: { status: 'CANCELLED' },
  });

  revalidatePath('/sessions');
  revalidatePath(`/sessions/${id}`);
  redirect('/sessions');
}

export async function uncancelSession(formData: FormData) {
  await requirePermission('session.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.trainingSession.update({
    where: { id },
    data: { status: 'PREPARATION' },
  });

  await logAudit({
    action: 'uncancel',
    entityType: 'TrainingSession',
    entityId: id,
    oldValues: { status: 'CANCELLED' },
    newValues: { status: 'PREPARATION' },
  });

  revalidatePath('/sessions');
  revalidatePath(`/sessions/${id}`);
  redirect('/sessions');
}
