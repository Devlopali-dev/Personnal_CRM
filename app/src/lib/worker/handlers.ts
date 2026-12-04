import type { Task } from '@prisma/client';
import type { HandlerContext, TaskHandler } from './types';
import { getSetting } from '@/lib/settings';
import {
  applyOrder,
  applyOrderStatus,
  applyRefund,
  fetchThriveCartTransactions,
  transactionToPayload,
  type ThriveCartDb,
  type ThriveCartOrderInput,
  type ThriveCartRefundInput,
} from '@/lib/thrivecart-core';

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

export const thrivecartOrderSync: TaskHandler = async (task, ctx) => {
  const payload = payloadOf(task);
  const integrationId = requireString(payload, 'integrationId');
  const externalEventId = requireString(payload, 'externalEventId');
  const kind = payload.kind;

  if (kind !== 'order' && kind !== 'refund' && kind !== 'status') {
    throw new Error('Payload invalide : type d\u2019événement ThriveCart inconnu.');
  }

  const db = ctx.prisma as unknown as ThriveCartDb;

  try {
    if (kind === 'order') {
      await applyOrder(db, payload.order as ThriveCartOrderInput);
    } else if (kind === 'refund') {
      await applyRefund(db, payload.refund as ThriveCartRefundInput);
    } else {
      await applyOrderStatus(db, payload.status as { orderId: string; status: 'FAILED' | 'CANCELLED' | 'PAID' });
    }
  } catch (err) {
    await ctx.prisma.externalEvent.updateMany({
      where: { integrationId, externalEventId },
      data: {
        status: 'FAILED',
        error: err instanceof Error ? err.message : String(err),
      },
    });
    throw err;
  }

  await ctx.prisma.externalEvent.updateMany({
    where: { integrationId, externalEventId },
    data: { status: 'PROCESSED', error: null, processedAt: new Date() },
  });
};

export const thrivecartOrderRefresh: TaskHandler = async (task, ctx) => {
  const payload = payloadOf(task);
  const integrationId = requireString(payload, 'integrationId');
  const externalEventId = requireString(payload, 'externalEventId');
  const orderId = requireString(payload, 'orderId');
  const transactionType = payload.transactionType === 'refund' ? 'refund' : undefined;

  const apiKey = await getSetting('THRIVECART_API_KEY');
  if (!apiKey) {
    throw new Error('Clé API ThriveCart non configurée.');
  }

  const db = ctx.prisma as unknown as ThriveCartDb;

  try {
    const { transactions } = await fetchThriveCartTransactions(
      apiKey,
      { query: orderId, transactionType },
    );
    const tx = transactions.find((t) => String(t.order_id) === String(orderId));
    if (!tx) {
      throw new Error(`Transaction ThriveCart introuvable (${orderId}).`);
    }

    const { payload: applied } = transactionToPayload(tx);
    if (applied.kind === 'order') {
      await applyOrder(db, applied.order);
    } else {
      await applyRefund(db, applied.refund);
    }
  } catch (err) {
    await ctx.prisma.externalEvent.updateMany({
      where: { integrationId, externalEventId },
      data: {
        status: 'FAILED',
        error: err instanceof Error ? err.message : String(err),
      },
    });
    throw err;
  }

  await ctx.prisma.externalEvent.updateMany({
    where: { integrationId, externalEventId },
    data: { status: 'PROCESSED', error: null, processedAt: new Date() },
  });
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
  'thrivecart.order.sync': thrivecartOrderSync,
  'thrivecart.order.refresh': thrivecartOrderRefresh,
  'session.upcoming': sessionUpcoming,
  'session.finished': sessionFinished,
};
