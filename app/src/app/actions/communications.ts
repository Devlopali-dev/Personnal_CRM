'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const CommTypeEnum = z.enum(['PRIVATE_MESSAGE', 'STUDENT_CHANNEL', 'TRAINING_CHANNEL', 'SESSION_CHANNEL']);

const ReferenceSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis'),
  type: CommTypeEnum,
  url: z.string().trim().min(1, 'URL requise').url('URL invalide'),
  externalId: z.string().trim().optional(),
  description: z.string().trim().optional(),
  studentId: z.string().trim().optional(),
  trainingId: z.string().trim().optional(),
  sessionId: z.string().trim().optional(),
  enrollmentId: z.string().trim().optional(),
});

export type ReferenceFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function opt(formData: FormData, key: string): string | undefined {
  const v = formData.get(key);
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

export async function createReference(
  _prev: ReferenceFormState | undefined,
  formData: FormData,
): Promise<ReferenceFormState> {
  await requirePermission('communication.write');

  const parsed = ReferenceSchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    url: formData.get('url'),
    externalId: opt(formData, 'externalId'),
    description: opt(formData, 'description'),
    studentId: opt(formData, 'studentId'),
    trainingId: opt(formData, 'trainingId'),
    sessionId: opt(formData, 'sessionId'),
    enrollmentId: opt(formData, 'enrollmentId'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const { studentId, trainingId, sessionId, enrollmentId, ...data } = parsed.data;

  const reference = await prisma.communicationReference.create({
    data: {
      ...data,
      externalId: data.externalId ?? null,
      description: data.description ?? null,
      students: studentId ? { create: { studentId } } : undefined,
      trainings: trainingId ? { create: { trainingId } } : undefined,
      sessions: sessionId ? { create: { sessionId } } : undefined,
      enrollments: enrollmentId ? { create: { enrollmentId } } : undefined,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'CommunicationReference',
    entityId: reference.id,
    studentId: studentId ?? undefined,
    newValues: { name: reference.name, type: reference.type },
  });

  revalidatePath('/communications');
  redirect(`/communications/${reference.id}`);
}

export async function updateReference(
  _prev: ReferenceFormState | undefined,
  formData: FormData,
): Promise<ReferenceFormState> {
  await requirePermission('communication.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = ReferenceSchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    url: formData.get('url'),
    externalId: opt(formData, 'externalId'),
    description: opt(formData, 'description'),
    studentId: opt(formData, 'studentId'),
    trainingId: opt(formData, 'trainingId'),
    sessionId: opt(formData, 'sessionId'),
    enrollmentId: opt(formData, 'enrollmentId'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const { studentId, trainingId, sessionId, enrollmentId, ...data } = parsed.data;

  const previous = await prisma.communicationReference.findUnique({ where: { id } });

  await prisma.$transaction(async (tx) => {
    await tx.communicationReference.update({
      where: { id },
      data: {
        ...data,
        externalId: data.externalId ?? null,
        description: data.description ?? null,
      },
    });

    await tx.communicationStudent.deleteMany({ where: { communicationId: id } });
    await tx.communicationTraining.deleteMany({ where: { communicationId: id } });
    await tx.communicationSession.deleteMany({ where: { communicationId: id } });
    await tx.communicationEnrollment.deleteMany({ where: { communicationId: id } });

    if (studentId) {
      await tx.communicationStudent.create({ data: { communicationId: id, studentId } });
    }
    if (trainingId) {
      await tx.communicationTraining.create({ data: { communicationId: id, trainingId } });
    }
    if (sessionId) {
      await tx.communicationSession.create({ data: { communicationId: id, sessionId } });
    }
    if (enrollmentId) {
      await tx.communicationEnrollment.create({ data: { communicationId: id, enrollmentId } });
    }
  });

  await logAudit({
    action: 'update',
    entityType: 'CommunicationReference',
    entityId: id,
    studentId: studentId ?? undefined,
    oldValues: previous ? { name: previous.name, type: previous.type } : undefined,
    newValues: { name: parsed.data.name, type: parsed.data.type },
  });

  revalidatePath('/communications');
  revalidatePath(`/communications/${id}`);
  redirect(`/communications/${id}`);
}

export async function deleteReference(formData: FormData) {
  await requirePermission('communication.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.communicationReference.findUnique({ where: { id } });

  await prisma.communicationReference.delete({ where: { id } });

  await logAudit({
    action: 'delete',
    entityType: 'CommunicationReference',
    entityId: id,
    oldValues: previous ? { name: previous.name, type: previous.type } : undefined,
  });

  revalidatePath('/communications');
  redirect('/communications');
}
