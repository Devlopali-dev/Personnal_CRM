import type { PrismaLike } from './types';
import { WORKER_DEFAULTS } from './constants';

export interface SchedulerDeps {
  prisma: PrismaLike;
  now?: () => Date;
  batchSize?: number;
  relanceAfterDays?: number;
  maxReminderCount?: number;
  paymentReminderAfterDays?: number;
  upcomingWindowDays?: number;
  finishedWindowDays?: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Une seule occurrence : on ne ré-enfile jamais si un task existe déjà (tous statuts). */
async function enqueueOnce(
  prisma: PrismaLike,
  type: string,
  key: string,
  value: string,
): Promise<boolean> {
  const existing = await prisma.task.findFirst({
    where: { type, payload: { path: [key], equals: value } },
  });
  if (existing) return false;

  await prisma.task.create({
    data: {
      type,
      status: 'PENDING',
      attempts: 0,
      payload: { [key]: value },
    },
  });
  return true;
}

/** Occurrence récurrente : on ne bloque que si un task est encore PENDING/RUNNING. */
async function enqueueRecurring(
  prisma: PrismaLike,
  type: string,
  key: string,
  value: string,
): Promise<boolean> {
  const existing = await prisma.task.findFirst({
    where: {
      type,
      status: { in: ['PENDING', 'RUNNING'] },
      payload: { path: [key], equals: value },
    },
  });
  if (existing) return false;

  await prisma.task.create({
    data: {
      type,
      status: 'PENDING',
      attempts: 0,
      payload: { [key]: value },
    },
  });
  return true;
}

export async function scheduleQuestionnaireRelances(deps: SchedulerDeps): Promise<number> {
  const {
    prisma,
    now = () => new Date(),
    batchSize = WORKER_DEFAULTS.batchSize,
    relanceAfterDays = WORKER_DEFAULTS.relanceAfterDays,
    maxReminderCount = WORKER_DEFAULTS.maxReminderCount,
  } = deps;

  const cutoff = new Date(now().getTime() - relanceAfterDays * DAY_MS);
  const responses = await prisma.questionnaireResponse.findMany<{
    id: string;
    reminderCount: number;
  }>({
    where: {
      status: { in: ['SENT', 'VIEWED'] },
      reminderCount: { lt: maxReminderCount },
      sentAt: { lte: cutoff },
    },
    orderBy: { sentAt: 'asc' },
    take: batchSize,
  });

  let count = 0;
  for (const response of responses) {
    if (await enqueueRecurring(prisma, 'questionnaire.relance', 'responseId', response.id)) {
      count += 1;
    }
  }
  return count;
}

export async function schedulePaymentReminders(deps: SchedulerDeps): Promise<number> {
  const {
    prisma,
    now = () => new Date(),
    batchSize = WORKER_DEFAULTS.batchSize,
    paymentReminderAfterDays = WORKER_DEFAULTS.paymentReminderAfterDays,
  } = deps;

  const cutoff = new Date(now().getTime() - paymentReminderAfterDays * DAY_MS);
  const invoices = await prisma.invoice.findMany<{ id: string }>({
    where: {
      status: 'UNPAID',
      dueDate: { lte: cutoff },
    },
    orderBy: { dueDate: 'asc' },
    take: batchSize,
  });

  let count = 0;
  for (const invoice of invoices) {
    if (await enqueueOnce(prisma, 'payment.reminder', 'invoiceId', invoice.id)) {
      count += 1;
    }
  }
  return count;
}

export async function scheduleSessionUpcoming(deps: SchedulerDeps): Promise<number> {
  const {
    prisma,
    now = () => new Date(),
    batchSize = WORKER_DEFAULTS.batchSize,
    upcomingWindowDays = WORKER_DEFAULTS.upcomingWindowDays,
  } = deps;

  const start = now();
  const end = new Date(start.getTime() + upcomingWindowDays * DAY_MS);
  const sessions = await prisma.trainingSession.findMany<{ id: string }>({
    where: {
      status: { in: ['OPEN', 'PREPARATION'] },
      startDate: { gte: start, lte: end },
    },
    take: batchSize,
  });

  let count = 0;
  for (const session of sessions) {
    if (await enqueueOnce(prisma, 'session.upcoming', 'sessionId', session.id)) {
      count += 1;
    }
  }
  return count;
}

export async function scheduleSessionFinished(deps: SchedulerDeps): Promise<number> {
  const {
    prisma,
    now = () => new Date(),
    batchSize = WORKER_DEFAULTS.batchSize,
    finishedWindowDays = WORKER_DEFAULTS.finishedWindowDays,
  } = deps;

  const since = new Date(now().getTime() - finishedWindowDays * DAY_MS);
  const sessions = await prisma.trainingSession.findMany<{ id: string }>({
    where: {
      status: 'COMPLETED',
      endDate: { gte: since, lte: now() },
    },
    take: batchSize,
  });

  let count = 0;
  for (const session of sessions) {
    if (await enqueueOnce(prisma, 'session.finished', 'sessionId', session.id)) {
      count += 1;
    }
  }
  return count;
}

export async function runSchedulers(deps: SchedulerDeps): Promise<number> {
  const [relances, payments, upcoming, finished] = await Promise.all([
    scheduleQuestionnaireRelances(deps),
    schedulePaymentReminders(deps),
    scheduleSessionUpcoming(deps),
    scheduleSessionFinished(deps),
  ]);
  return relances + payments + upcoming + finished;
}
