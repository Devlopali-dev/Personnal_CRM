'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const QuestionInput = z.object({
  label: z.string().trim().min(1, 'Intitulé requis'),
  type: z.enum([
    'FREE_TEXT',
    'SHORT_ANSWER',
    'SINGLE_CHOICE',
    'MULTIPLE_CHOICE',
    'YES_NO',
    'RATING',
    'SATISFACTION_SCALE',
    'NUMERIC_SCALE',
  ]),
  required: z.boolean(),
  options: z.array(z.string().trim().min(1)).optional(),
});

const QuestionnaireSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis'),
  description: z.string().trim().optional(),
  questions: z.array(QuestionInput).min(1, 'Au moins une question requise'),
});

export type QuestionnaireFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

const CHOICE_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE'];

function parseQuestions(formData: FormData) {
  const labels = formData.getAll('questionLabel') as string[];
  const types = formData.getAll('questionType') as string[];
  const requireds = formData.getAll('questionRequired') as string[];
  const optionsList = formData.getAll('questionOptions') as string[];
  const questions: z.infer<typeof QuestionInput>[] = [];
  let optionIndex = 0;
  for (let i = 0; i < labels.length; i++) {
    const label = (labels[i] ?? '').trim();
    if (!label) continue;
    const type = (types[i] ?? 'FREE_TEXT') as z.infer<typeof QuestionInput>['type'];
    const optionsRaw = (optionsList[optionIndex] ?? '').trim();
    const options =
      CHOICE_TYPES.includes(type) && optionsRaw
        ? optionsRaw
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;
    if (CHOICE_TYPES.includes(type)) optionIndex++;
    questions.push({ label, type, required: requireds.includes(String(i)), options });
  }
  return questions;
}

export async function createQuestionnaire(
  _prev: QuestionnaireFormState | undefined,
  formData: FormData,
): Promise<QuestionnaireFormState> {
  await requirePermission('questionnaire.write');

  const parsed = QuestionnaireSchema.safeParse({
    name: formData.get('name'),
    description: (formData.get('description') as string) || undefined,
    questions: parseQuestions(formData),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const questionnaire = await prisma.questionnaire.create({
    data: {
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      versions: {
        create: {
          versionNumber: 1,
          isCurrent: true,
          questions: {
            create: parsed.data.questions.map((q, i) => ({
              label: q.label,
              type: q.type,
              required: q.required,
              order: i + 1,
              options: q.options ?? undefined,
            })),
          },
        },
      },
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'Questionnaire',
    entityId: questionnaire.id,
    newValues: { name: questionnaire.name, questionCount: parsed.data.questions.length },
  });

  revalidatePath('/questionnaires');
  redirect(`/questionnaires/${questionnaire.id}`);
}

export async function updateQuestionnaire(
  _prev: QuestionnaireFormState | undefined,
  formData: FormData,
): Promise<QuestionnaireFormState> {
  await requirePermission('questionnaire.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = QuestionnaireSchema.safeParse({
    name: formData.get('name'),
    description: (formData.get('description') as string) || undefined,
    questions: parseQuestions(formData),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.questionnaire.findUnique({ where: { id } });

  await prisma.$transaction(async (tx) => {
    const version = await tx.questionnaireVersion.findFirst({
      where: { questionnaireId: id, isCurrent: true },
      orderBy: { versionNumber: 'desc' },
    });

    await tx.questionnaire.update({
      where: { id },
      data: { name: parsed.data.name, description: parsed.data.description ?? null },
    });

    if (version) {
      await tx.question.deleteMany({ where: { versionId: version.id } });
      await tx.question.createMany({
        data: parsed.data.questions.map((q, i) => ({
          versionId: version.id,
          label: q.label,
          type: q.type,
          required: q.required,
          order: i + 1,
          options: q.options ?? undefined,
        })),
      });
    } else {
      await tx.questionnaireVersion.create({
        data: {
          questionnaireId: id,
          versionNumber: 1,
          isCurrent: true,
          questions: {
            create: parsed.data.questions.map((q, i) => ({
              label: q.label,
              type: q.type,
              required: q.required,
              order: i + 1,
              options: q.options ?? undefined,
            })),
          },
        },
      });
    }
  });

  await logAudit({
    action: 'update',
    entityType: 'Questionnaire',
    entityId: id,
    oldValues: previous ? { name: previous.name } : undefined,
    newValues: { name: parsed.data.name, questionCount: parsed.data.questions.length },
  });

  revalidatePath('/questionnaires');
  revalidatePath(`/questionnaires/${id}`);
  redirect(`/questionnaires/${id}`);
}

export async function archiveQuestionnaire(formData: FormData) {
  await requirePermission('questionnaire.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.questionnaire.update({ where: { id }, data: { isArchived: true } });

  await logAudit({
    action: 'archive',
    entityType: 'Questionnaire',
    entityId: id,
    oldValues: { isArchived: false },
    newValues: { isArchived: true },
  });

  revalidatePath('/questionnaires');
  revalidatePath(`/questionnaires/${id}`);
  redirect('/questionnaires');
}

export async function unarchiveQuestionnaire(formData: FormData) {
  await requirePermission('questionnaire.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.questionnaire.update({ where: { id }, data: { isArchived: false } });

  await logAudit({
    action: 'restore',
    entityType: 'Questionnaire',
    entityId: id,
    oldValues: { isArchived: true },
    newValues: { isArchived: false },
  });

  revalidatePath('/questionnaires');
  revalidatePath(`/questionnaires/${id}`);
  redirect('/questionnaires');
}
