'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const ActionSchema = z.object({
  title: z.string().trim().min(1, 'Titre requis'),
  description: z.string().trim().optional().default(''),
  category: z.enum(['DIFFICULTY', 'COMPLAINT', 'CORRECTIVE_ACTION']),
  status: z.enum(['OPEN', 'IN_PROGRESS', 'DONE', 'CANCELLED']),
  dueDate: z.coerce.date().nullish(),
  evidenceNote: z.string().trim().optional().default(''),
  linkedEntityType: z.string().trim().optional().default(''),
  linkedEntityId: z.string().trim().optional().default(''),
});

export type QualityFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function createAction(
  _prev: QualityFormState | undefined,
  formData: FormData,
): Promise<QualityFormState> {
  await requirePermission('quality.write');

  const parsed = ActionSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description'),
    category: formData.get('category'),
    status: formData.get('status'),
    dueDate: formData.get('dueDate'),
    evidenceNote: formData.get('evidenceNote'),
    linkedEntityType: formData.get('linkedEntityType'),
    linkedEntityId: formData.get('linkedEntityId'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const action = await prisma.improvementAction.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description || null,
      category: parsed.data.category,
      status: parsed.data.status,
      dueDate: parsed.data.dueDate ?? null,
      evidenceNote: parsed.data.evidenceNote || null,
      linkedEntityType: parsed.data.linkedEntityType || null,
      linkedEntityId: parsed.data.linkedEntityId || null,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'ImprovementAction',
    entityId: action.id,
    newValues: {
      title: action.title,
      category: action.category,
      status: action.status,
    },
  });

  revalidatePath('/quality');
  redirect(`/quality/${action.id}`);
}

export async function updateAction(
  _prev: QualityFormState | undefined,
  formData: FormData,
): Promise<QualityFormState> {
  await requirePermission('quality.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = ActionSchema.safeParse({
    title: formData.get('title'),
    description: formData.get('description'),
    category: formData.get('category'),
    status: formData.get('status'),
    dueDate: formData.get('dueDate'),
    evidenceNote: formData.get('evidenceNote'),
    linkedEntityType: formData.get('linkedEntityType'),
    linkedEntityId: formData.get('linkedEntityId'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const resolvedAt =
    parsed.data.status === 'DONE' ? new Date() : null;

  const previous = await prisma.improvementAction.findUnique({ where: { id } });

  await prisma.improvementAction.update({
    where: { id },
    data: {
      title: parsed.data.title,
      description: parsed.data.description || null,
      category: parsed.data.category,
      status: parsed.data.status,
      dueDate: parsed.data.dueDate ?? null,
      resolvedAt,
      evidenceNote: parsed.data.evidenceNote || null,
      linkedEntityType: parsed.data.linkedEntityType || null,
      linkedEntityId: parsed.data.linkedEntityId || null,
    },
  });

  await logAudit({
    action: 'update',
    entityType: 'ImprovementAction',
    entityId: id,
    oldValues: previous
      ? { title: previous.title, category: previous.category, status: previous.status }
      : undefined,
    newValues: {
      title: parsed.data.title,
      category: parsed.data.category,
      status: parsed.data.status,
    },
  });

  revalidatePath('/quality');
  revalidatePath(`/quality/${id}`);
  redirect(`/quality/${id}`);
}

export async function deleteAction(formData: FormData) {
  await requirePermission('quality.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.improvementAction.delete({ where: { id } });

  await logAudit({
    action: 'delete',
    entityType: 'ImprovementAction',
    entityId: id,
  });

  revalidatePath('/quality');
  redirect('/quality');
}
