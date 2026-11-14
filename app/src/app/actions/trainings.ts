'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const TrainingSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis'),
  reference: z.string().trim().min(1, 'Référence requise'),
  description: z.string().trim().optional(),
  publicTarget: z.string().trim().optional(),
  prerequisites: z.string().trim().optional(),
  durationHours: z.coerce.number().int().min(0, 'Durée invalide'),
  priceCents: z.coerce.number().int().min(0, 'Prix invalide'),
  pedagogicalMethods: z.string().trim().optional(),
  skillsTargeted: z.string().trim().optional(),
  evaluationMethods: z.string().trim().optional(),
  isActive: z.coerce.boolean().optional(),
});

export type TrainingFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function normalize(data: z.infer<typeof TrainingSchema>) {
  return {
    name: data.name,
    reference: data.reference,
    description: data.description || null,
    publicTarget: data.publicTarget || null,
    prerequisites: data.prerequisites || null,
    durationHours: data.durationHours,
    priceCents: data.priceCents,
    pedagogicalMethods: data.pedagogicalMethods || null,
    skillsTargeted: data.skillsTargeted || null,
    evaluationMethods: data.evaluationMethods || null,
    isActive: data.isActive ?? true,
  };
}

export async function createTraining(
  _prev: TrainingFormState | undefined,
  formData: FormData,
): Promise<TrainingFormState> {
  await requirePermission('training.write');

  const parsed = TrainingSchema.safeParse({
    name: formData.get('name'),
    reference: formData.get('reference'),
    description: formData.get('description'),
    publicTarget: formData.get('publicTarget'),
    prerequisites: formData.get('prerequisites'),
    durationHours: formData.get('durationHours'),
    priceCents: formData.get('priceCents'),
    pedagogicalMethods: formData.get('pedagogicalMethods'),
    skillsTargeted: formData.get('skillsTargeted'),
    evaluationMethods: formData.get('evaluationMethods'),
    isActive: formData.get('isActive') === 'on',
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  let training;
  try {
    training = await prisma.training.create({
      data: {
        ...normalize(parsed.data),
        versions: {
          create: {
            versionNumber: 1,
            objectives: null,
            program: null,
            durationHours: parsed.data.durationHours,
            priceCents: parsed.data.priceCents,
            isCurrent: true,
          },
        },
      },
    });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { formError: 'Cette référence existe déjà.' };
    }
    throw err;
  }

  await logAudit({
    action: 'create',
    entityType: 'Training',
    entityId: training.id,
    newValues: { name: training.name, reference: training.reference },
  });

  revalidatePath('/trainings');
  redirect(`/trainings/${training.id}/edit`);
}

export async function updateTraining(
  _prev: TrainingFormState | undefined,
  formData: FormData,
): Promise<TrainingFormState> {
  await requirePermission('training.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = TrainingSchema.safeParse({
    name: formData.get('name'),
    reference: formData.get('reference'),
    description: formData.get('description'),
    publicTarget: formData.get('publicTarget'),
    prerequisites: formData.get('prerequisites'),
    durationHours: formData.get('durationHours'),
    priceCents: formData.get('priceCents'),
    pedagogicalMethods: formData.get('pedagogicalMethods'),
    skillsTargeted: formData.get('skillsTargeted'),
    evaluationMethods: formData.get('evaluationMethods'),
    isActive: formData.get('isActive') === 'on',
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.training.findUnique({ where: { id } });

  try {
    await prisma.training.update({
      where: { id },
      data: normalize(parsed.data),
    });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { formError: 'Cette référence existe déjà.' };
    }
    throw err;
  }

  await logAudit({
    action: 'update',
    entityType: 'Training',
    entityId: id,
    oldValues: previous ? { name: previous.name, reference: previous.reference } : undefined,
    newValues: { name: parsed.data.name, reference: parsed.data.reference },
  });

  revalidatePath('/trainings');
  revalidatePath(`/trainings/${id}/edit`);
  redirect(`/trainings/${id}/edit`);
}

export async function archiveTraining(formData: FormData) {
  await requirePermission('training.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.training.update({
    where: { id },
    data: { isArchived: true },
  });

  await logAudit({
    action: 'archive',
    entityType: 'Training',
    entityId: id,
    oldValues: { isArchived: false },
    newValues: { isArchived: true },
  });

  revalidatePath('/trainings');
  redirect('/trainings');
}

export async function restoreTraining(formData: FormData) {
  await requirePermission('training.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.training.update({
    where: { id },
    data: { isArchived: false },
  });

  await logAudit({
    action: 'restore',
    entityType: 'Training',
    entityId: id,
    oldValues: { isArchived: true },
    newValues: { isArchived: false },
  });

  revalidatePath('/trainings');
  redirect('/trainings');
}
