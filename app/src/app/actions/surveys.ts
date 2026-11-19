'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { SURVEY_TRIGGERS } from '@/lib/survey-triggers';

const SurveySchema = z.object({
  trainingId: z.string().trim().min(1, 'Formation requise'),
  questionnaireId: z.string().trim().min(1, 'Questionnaire requis'),
  trigger: z.enum(SURVEY_TRIGGERS),
});

export type SurveyFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

const DUPLICATE_MESSAGE =
  'Ce questionnaire est déjà associé à cette formation pour ce déclencheur.';

export async function createSurvey(
  _prev: SurveyFormState | undefined,
  formData: FormData,
): Promise<SurveyFormState> {
  await requirePermission('questionnaire.write');

  const parsed = SurveySchema.safeParse({
    trainingId: formData.get('trainingId'),
    questionnaireId: formData.get('questionnaireId'),
    trigger: formData.get('trigger'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  let survey;
  try {
    survey = await prisma.trainingSurvey.create({ data: parsed.data });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { formError: DUPLICATE_MESSAGE };
    }
    throw err;
  }

  await logAudit({
    action: 'create',
    entityType: 'TrainingSurvey',
    entityId: survey.id,
    newValues: {
      trainingId: survey.trainingId,
      questionnaireId: survey.questionnaireId,
      trigger: survey.trigger,
    },
  });

  revalidatePath('/surveys');
  redirect('/surveys');
}

export async function updateSurvey(
  _prev: SurveyFormState | undefined,
  formData: FormData,
): Promise<SurveyFormState> {
  await requirePermission('questionnaire.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = SurveySchema.safeParse({
    trainingId: formData.get('trainingId'),
    questionnaireId: formData.get('questionnaireId'),
    trigger: formData.get('trigger'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.trainingSurvey.findUnique({ where: { id } });
  if (!previous) return { formError: 'Association de questionnaire introuvable.' };

  let survey;
  try {
    survey = await prisma.trainingSurvey.update({
      where: { id },
      data: parsed.data,
    });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { formError: DUPLICATE_MESSAGE };
    }
    throw err;
  }

  await logAudit({
    action: 'update',
    entityType: 'TrainingSurvey',
    entityId: id,
    oldValues: {
      trainingId: previous.trainingId,
      questionnaireId: previous.questionnaireId,
      trigger: previous.trigger,
    },
    newValues: {
      trainingId: survey.trainingId,
      questionnaireId: survey.questionnaireId,
      trigger: survey.trigger,
    },
  });

  revalidatePath('/surveys');
  revalidatePath(`/surveys/${id}/edit`);
  redirect('/surveys');
}

export async function deleteSurvey(formData: FormData) {
  await requirePermission('questionnaire.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.trainingSurvey.findUnique({ where: { id } });
  if (!previous) return;

  await prisma.trainingSurvey.delete({ where: { id } });

  await logAudit({
    action: 'delete',
    entityType: 'TrainingSurvey',
    entityId: id,
    oldValues: {
      trainingId: previous.trainingId,
      questionnaireId: previous.questionnaireId,
      trigger: previous.trigger,
    },
  });

  revalidatePath('/surveys');
  redirect('/surveys');
}
