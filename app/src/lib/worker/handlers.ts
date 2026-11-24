import type { Task } from '@prisma/client';
import type { HandlerContext, TaskHandler } from './types';

function payloadOf(task: Task): Record<string, unknown> {
  if (task.payload && typeof task.payload === 'object' && !Array.isArray(task.payload)) {
    return task.payload as Record<string, unknown>;
  }
  return {};
}

function requireString(payload: Record<string, unknown>, key: string): string {
  const value = payload[key];
  if (typeof value !== 'string' || !value) {
    throw new Error(`Payload invalide : « ${key} » manquant.`);
  }
  return value;
}

function formatEur(cents: number): string {
  return `${(cents / 100).toFixed(2).replace('.', ',')} €`;
}

function formatDate(d: Date | null | undefined): string {
  return d ? d.toISOString().slice(0, 10) : '—';
}

async function logEmail(
  ctx: HandlerContext,
  input: { to: string; subject: string; text: string; studentId?: string; enrollmentId?: string },
  result: { ok: boolean; externalId?: string; error?: string },
) {
  await ctx.prisma.emailLog.create({
    data: {
      toEmail: input.to,
      subject: input.subject,
      body: input.text,
      studentId: input.studentId,
      enrollmentId: input.enrollmentId,
      status: result.ok ? 'SENT' : 'FAILED',
      externalId: result.ok ? result.externalId : undefined,
      error: result.ok ? undefined : result.error,
      sentAt: new Date(),
    },
  });
}

export const questionnaireRelance: TaskHandler = async (task, ctx) => {
  const responseId = requireString(payloadOf(task), 'responseId');

  const response = await ctx.prisma.questionnaireResponse.findUnique<{
    id: string;
    status: string;
    secureToken: string;
    sentAt: Date | null;
    reminderCount: number;
    student: { id: string; firstName: string; lastName: string; email: string | null } | null;
    version: { questionnaire: { name: string } };
  }>({
    where: { id: responseId },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
      version: { include: { questionnaire: { select: { name: true } } } },
    },
  });

  if (!response) throw new Error(`Réponse questionnaire introuvable (${responseId}).`);
  if (response.status === 'COMPLETED') return;

  const student = response.student;
  if (!student?.email) return;

  const questionnaireName = response.version.questionnaire.name;
  const link = `${ctx.appUrl}/repondre/${response.secureToken}`;
  const text = [
    `Bonjour ${student.firstName} ${student.lastName},`,
    '',
    `Vous n'avez pas encore répondu au questionnaire « ${questionnaireName} ».`,
    `Votre retour nous aide à améliorer nos formations :`,
    link,
    '',
    'Merci d\u2019avance,',
    'L\u2019équipe formation',
  ].join('\n');

  const result = await ctx.sendEmail({
    to: student.email,
    subject: `Relance — ${questionnaireName}`,
    text,
  });

  await logEmail(ctx, { to: student.email, subject: `Relance — ${questionnaireName}`, text, studentId: student.id }, result);

  await ctx.prisma.questionnaireResponse.update({
    where: { id: responseId },
    data: {
      reminderCount: { increment: 1 },
      status: response.status === 'TO_SEND' ? 'SENT' : response.status,
      sentAt: response.sentAt ?? new Date(),
    },
  });

  if (!result.ok) throw new Error(`Échec de l\u2019envoi de la relance : ${result.error}`);
};

export const paymentReminder: TaskHandler = async (task, ctx) => {
  const invoiceId = requireString(payloadOf(task), 'invoiceId');

  const invoice = await ctx.prisma.invoice.findUnique<{
    id: string;
    number: string;
    status: string;
    totalCents: number;
    dueDate: Date;
    student: { id: string; firstName: string; lastName: string; email: string | null } | null;
  }>({
    where: { id: invoiceId },
    include: {
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });

  if (!invoice) throw new Error(`Facture introuvable (${invoiceId}).`);
  if (['PAID', 'REFUNDED', 'CANCELLED'].includes(invoice.status)) return;

  const student = invoice.student;
  if (!student?.email) return;

  const text = [
    `Bonjour ${student.firstName} ${student.lastName},`,
    '',
    `Nous vous rappelons que la facture ${invoice.number} d'un montant de ${formatEur(invoice.totalCents)}`,
    `est toujours en attente de règlement (échéance : ${formatDate(invoice.dueDate)}).`,
    '',
    'Merci de bien vouloir procéder au paiement dans les plus brefs délais.',
    '',
    'L\u2019équipe formation',
  ].join('\n');

  const result = await ctx.sendEmail({
    to: student.email,
    subject: `Rappel de paiement — Facture ${invoice.number}`,
    text,
  });

  await logEmail(ctx, { to: student.email, subject: `Rappel de paiement — Facture ${invoice.number}`, text, studentId: student.id }, result);

  if (invoice.dueDate.getTime() < Date.now() && invoice.status === 'UNPAID') {
    await ctx.prisma.invoice.update({ where: { id: invoiceId }, data: { status: 'LATE' } });
  }

  if (!result.ok) throw new Error(`Échec de l\u2019envoi du rappel : ${result.error}`);
};

export const sessionUpcoming: TaskHandler = async (task, ctx) => {
  const sessionId = requireString(payloadOf(task), 'sessionId');

  const session = await ctx.prisma.trainingSession.findUnique<{
    id: string;
    startDate: Date;
    training: { name: string };
    enrollments: Array<{
      id: string;
      student: { id: string; firstName: string; lastName: string; email: string | null } | null;
    }>;
  }>({
    where: { id: sessionId },
    include: {
      training: { select: { name: true } },
      enrollments: { include: { student: { select: { id: true, firstName: true, lastName: true, email: true } } } },
    },
  });

  if (!session) throw new Error(`Session introuvable (${sessionId}).`);

  const students = session.enrollments
    .map((e) => e.student)
    .filter((s): s is { id: string; firstName: string; lastName: string; email: string } => Boolean(s?.email));

  const trainingName = session.training.name;
  for (const student of students) {
    const text = [
      `Bonjour ${student.firstName} ${student.lastName},`,
      '',
      `Votre formation « ${trainingName} » débute le ${formatDate(session.startDate)}.`,
      `Retrouvez tous les détails pratiques dans votre espace.`,
      '',
      'À bientôt,',
      'L\u2019équipe formation',
    ].join('\n');

    const result = await ctx.sendEmail({
      to: student.email,
      subject: `Convocation — ${trainingName}`,
      text,
    });

    await logEmail(ctx, { to: student.email, subject: `Convocation — ${trainingName}`, text, studentId: student.id }, result);

    if (!result.ok) throw new Error(`Échec de l\u2019envoi de la convocation : ${result.error}`);
  }
};

export const sessionFinished: TaskHandler = async (task, ctx) => {
  const sessionId = requireString(payloadOf(task), 'sessionId');

  const session = await ctx.prisma.trainingSession.findUnique<{
    id: string;
    endDate: Date;
    training: {
      name: string;
      surveys: Array<{ trigger: string; questionnaireId: string }>;
    };
    enrollments: Array<{
      id: string;
      student: { id: string; firstName: string; lastName: string; email: string | null } | null;
    }>;
  }>({
    where: { id: sessionId },
    include: {
      training: { include: { surveys: true } },
      enrollments: { include: { student: { select: { id: true, firstName: true, lastName: true, email: true } } } },
    },
  });

  if (!session) throw new Error(`Session introuvable (${sessionId}).`);

  const survey = session.training.surveys.find(
    (s) => s.trigger === 'SATISFACTION_HOT' || s.trigger === 'SATISFACTION_COLD',
  );
  const version = survey
    ? await ctx.prisma.questionnaireVersion.findFirst<{ id: string }>({
        where: { questionnaireId: survey.questionnaireId, isCurrent: true },
      })
    : null;

  const trainingName = session.training.name;
  for (const enrollment of session.enrollments) {
    const student = enrollment.student;
    if (!student?.email) continue;

    const doneText = [
      `Bonjour ${student.firstName} ${student.lastName},`,
      '',
      `Votre formation « ${trainingName} » est terminée depuis le ${formatDate(session.endDate)}.`,
      `Félicitations pour ce parcours !`,
      '',
      'L\u2019équipe formation',
    ].join('\n');

    const doneResult = await ctx.sendEmail({
      to: student.email,
      subject: `Formation terminée — ${trainingName}`,
      text: doneText,
    });

    await logEmail(ctx, { to: student.email, subject: `Formation terminée — ${trainingName}`, text: doneText, studentId: student.id, enrollmentId: enrollment.id }, doneResult);
    if (!doneResult.ok) throw new Error(`Échec de l\u2019envoi de fin de formation : ${doneResult.error}`);

    if (version) {
      const response = await ctx.prisma.questionnaireResponse.upsert<{
        id: string;
        secureToken: string;
      }>({
        where: { versionId_studentId: { versionId: version.id, studentId: student.id } },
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
          studentId: student.id,
          status: 'SENT',
          sentAt: new Date(),
          secureToken: crypto.randomUUID(),
        },
      });

      const surveyText = [
        `Bonjour ${student.firstName} ${student.lastName},`,
        '',
        `Votre formation « ${trainingName} » est terminée. Pour nous aider à progresser,`,
        `merci de répondre à ce court questionnaire de satisfaction :`,
        `${ctx.appUrl}/repondre/${response.secureToken}`,
        '',
        'Merci d\u2019avance,',
        'L\u2019équipe formation',
      ].join('\n');

      const surveyResult = await ctx.sendEmail({
        to: student.email,
        subject: `Votre avis — ${trainingName}`,
        text: surveyText,
      });

      await logEmail(ctx, { to: student.email, subject: `Votre avis — ${trainingName}`, text: surveyText, studentId: student.id, enrollmentId: enrollment.id }, surveyResult);
      if (!surveyResult.ok) throw new Error(`Échec de l\u2019envoi du questionnaire : ${surveyResult.error}`);
    }
  }
};

export const handlers: Record<string, TaskHandler> = {
  'questionnaire.relance': questionnaireRelance,
  'payment.reminder': paymentReminder,
  'session.upcoming': sessionUpcoming,
  'session.finished': sessionFinished,
};
