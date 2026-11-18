'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export type QuestionnaireResponseFormState = {
  ok?: boolean;
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function sendQuestionnaire(formData: FormData) {
  await requirePermission('questionnaire.write');

  const questionnaireId = formData.get('questionnaireId');
  const studentIds = formData.getAll('studentIds');
  if (typeof questionnaireId !== 'string' || !questionnaireId) return;

  const questionnaire = await prisma.questionnaire.findUnique({
    where: { id: questionnaireId },
    include: {
      versions: { orderBy: { versionNumber: 'desc' }, take: 1 },
    },
  });
  if (!questionnaire) return;

  const version = questionnaire.versions[0];
  if (!version) return;

  const ids = [...new Set(studentIds.filter((s): s is string => typeof s === 'string'))];

  for (const studentId of ids) {
    await prisma.questionnaireResponse.upsert({
      where: { versionId_studentId: { versionId: version.id, studentId } },
      update: {
        status: 'SENT',
        sentAt: new Date(),
        viewedAt: null,
        completedAt: null,
        secureToken: crypto.randomUUID(),
        answers: { deleteMany: {} },
      },
      create: {
        versionId: version.id,
        studentId,
        status: 'SENT',
        sentAt: new Date(),
        secureToken: crypto.randomUUID(),
      },
    });
  }

  await logAudit({
    action: 'send',
    entityType: 'Questionnaire',
    entityId: questionnaireId,
    newValues: { studentCount: ids.length, version: version.versionNumber },
  });

  revalidatePath(`/questionnaires/${questionnaireId}`);
  revalidatePath('/questionnaires');
  redirect(`/questionnaires/${questionnaireId}`);
}

export async function markResponseViewed(token: string) {
  if (!token) return;

  const response = await prisma.questionnaireResponse.findUnique({
    where: { secureToken: token },
    select: { id: true, status: true },
  });
  if (!response || response.status === 'COMPLETED' || response.status === 'VIEWED') return;

  await prisma.questionnaireResponse.update({
    where: { id: response.id },
    data: { status: 'VIEWED', viewedAt: new Date() },
  });

  await logAudit({
    action: 'view',
    entityType: 'QuestionnaireResponse',
    entityId: response.id,
    newValues: { status: 'VIEWED' },
  });

  revalidatePath(`/repondre/${token}`);
}

export async function submitQuestionnaireResponse(
  _prev: QuestionnaireResponseFormState | undefined,
  formData: FormData,
): Promise<QuestionnaireResponseFormState> {
  const token = formData.get('token');
  if (typeof token !== 'string' || !token) {
    return { formError: 'Lien invalide.' };
  }

  const response = await prisma.questionnaireResponse.findUnique({
    where: { secureToken: token },
    include: {
      version: {
        include: {
          questionnaire: true,
          questions: { orderBy: { order: 'asc' } },
        },
      },
      student: true,
    },
  });
  if (!response) return { formError: 'Lien invalide.' };
  if (response.status === 'COMPLETED') {
    return { ok: true };
  }

  const questions = response.version.questions;
  const answers: Array<{ questionId: string; value: Prisma.InputJsonValue }> = [];
  const errors: Record<string, string[]> = {};

  for (const question of questions) {
    const field = `answer_${question.id}`;
    if (question.type === 'MULTIPLE_CHOICE') {
      const values = formData.getAll(field).filter((v): v is string => typeof v === 'string');
      if (question.required && values.length === 0) errors[field] = ['Réponse requise.'];
      if (values.length > 0) answers.push({ questionId: question.id, value: values });
    } else {
      const value = formData.get(field);
      const raw = typeof value === 'string' ? value.trim() : '';
      if (question.required && !raw) errors[field] = ['Réponse requise.'];
      if (raw) {
        const parsed =
          question.type === 'RATING' ||
          question.type === 'SATISFACTION_SCALE' ||
          question.type === 'NUMERIC_SCALE'
            ? Number(raw)
            : raw;
        answers.push({ questionId: question.id, value: parsed as Prisma.InputJsonValue });
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { errors };
  }

  await prisma.$transaction(async (tx) => {
    await tx.questionnaireAnswer.deleteMany({ where: { responseId: response.id } });
    if (answers.length > 0) {
      await tx.questionnaireAnswer.createMany({
        data: answers.map((a) => ({ ...a, responseId: response.id })),
      });
    }
    await tx.questionnaireResponse.update({
      where: { id: response.id },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });
  });

  await logAudit({
    action: 'complete',
    entityType: 'QuestionnaireResponse',
    entityId: response.id,
    studentId: response.studentId,
    newValues: { status: 'COMPLETED', questionnaireId: response.version.questionnaireId },
  });

  revalidatePath(`/repondre/${token}`);
  return { ok: true };
}
