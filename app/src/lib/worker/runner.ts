import type { Task } from '@prisma/client';
import { config } from '@/lib/config';
import { sendEmail } from '@/lib/email-core';
import type { EmailSender, HandlerContext, TaskHandler } from './types';
import type { SchedulerDeps } from './scheduler';
import { handlers as defaultHandlers } from './handlers';
import { backoffMs, WORKER_DEFAULTS } from './constants';

export interface RunOptions extends SchedulerDeps {
  handlers?: Record<string, TaskHandler>;
  fetchImpl?: typeof fetch;
  maxTaskAttempts?: number;
  maxWebhookAttempts?: number;
  taskStaleMs?: number;
  webhookTimeoutMs?: number;
  intervalMs?: number;
  sendEmail?: EmailSender;
  appUrl?: string;
  emailFrom?: string;
  logger?: (msg: string) => void;
  scheduler?: (deps: SchedulerDeps) => Promise<number>;
  shouldContinue?: () => boolean;
  /** Restreint le claim aux tâches dont le type commence par ce préfixe (ex. un worker dédié). */
  taskTypePrefix?: string;
  /** Restreint le claim aux webhooks dont l'événement commence par ce préfixe (ex. un worker dédié). */
  webhookEventTypePrefix?: string;
}

export interface RunSummary {
  tasksClaimed: number;
  tasksSuccess: number;
  tasksFailed: number;
  tasksGivenUp: number;
  webhooksClaimed: number;
  webhooksSuccess: number;
  webhooksFailed: number;
  webhooksGivenUp: number;
}

function buildContext(opts: RunOptions): HandlerContext {
  return {
    prisma: opts.prisma,
    sendEmail: opts.sendEmail ?? sendEmail,
    appUrl: opts.appUrl ?? config.appUrl,
    emailFrom: opts.emailFrom ?? config.emailFrom,
  };
}

async function claimTasks(opts: RunOptions): Promise<Task[]> {
  const now = opts.now?.() ?? new Date();
  const staleBefore = new Date(now.getTime() - (opts.taskStaleMs ?? WORKER_DEFAULTS.taskStaleMs));
  const typeFilter = opts.taskTypePrefix ? { type: { startsWith: opts.taskTypePrefix } } : undefined;

  await opts.prisma.task.updateMany({
    where: { status: 'RUNNING', updatedAt: { lt: staleBefore }, ...typeFilter },
    data: { status: 'PENDING', lastError: 'Reprise automatique après interruption du worker' },
  });

  return opts.prisma.$transaction(async (tx) => {
    const found = await tx.task.findMany<Task>({
      where: {
        status: 'PENDING',
        ...typeFilter,
        OR: [{ nextRunAt: null }, { nextRunAt: { lte: now } }],
      },
      orderBy: { createdAt: 'asc' },
      take: opts.batchSize ?? WORKER_DEFAULTS.batchSize,
    });

    const ids = found.map((t) => t.id);
    if (ids.length > 0) {
      await tx.task.updateMany({ where: { id: { in: ids } }, data: { status: 'RUNNING' } });
    }
    return found;
  });
}

export async function processTasks(
  opts: RunOptions,
): Promise<Pick<RunSummary, 'tasksClaimed' | 'tasksSuccess' | 'tasksFailed' | 'tasksGivenUp'>> {
  const prisma = opts.prisma;
  const handlers = opts.handlers ?? defaultHandlers;
  const maxAttempts = opts.maxTaskAttempts ?? WORKER_DEFAULTS.maxTaskAttempts;
  const now = opts.now?.() ?? new Date();
  const ctx = buildContext(opts);

  const claimed = await claimTasks(opts);
  const stats = {
    tasksClaimed: claimed.length,
    tasksSuccess: 0,
    tasksFailed: 0,
    tasksGivenUp: 0,
  };

  for (const task of claimed) {
    const handler = handlers[task.type];
    if (!handler) {
      await prisma.task.update({
        where: { id: task.id },
        data: {
          status: 'FAILED',
          lastError: `Aucun handler pour le type « ${task.type} ».`,
          attempts: { increment: 1 },
        },
      });
      stats.tasksFailed += 1;
      continue;
    }

    try {
      await handler(task, ctx);
      await prisma.task.update({
        where: { id: task.id },
        data: { status: 'SUCCESS', lastError: null, nextRunAt: null },
      });
      stats.tasksSuccess += 1;
    } catch (err) {
      const attempts = task.attempts + 1;
      const message = err instanceof Error ? err.message : String(err);

      if (attempts >= maxAttempts) {
        await prisma.task.update({
          where: { id: task.id },
          data: { status: 'GIVEN_UP', lastError: message, attempts },
        });
        stats.tasksGivenUp += 1;
      } else {
        await prisma.task.update({
          where: { id: task.id },
          data: {
            status: 'FAILED',
            lastError: message,
            attempts,
            nextRunAt: new Date(now.getTime() + backoffMs(attempts)),
          },
        });
        stats.tasksFailed += 1;
      }
    }
  }

  return stats;
}

export async function processWebhooks(
  opts: RunOptions,
): Promise<Pick<RunSummary, 'webhooksClaimed' | 'webhooksSuccess' | 'webhooksFailed' | 'webhooksGivenUp'>> {
  const prisma = opts.prisma;
  const maxAttempts = opts.maxWebhookAttempts ?? WORKER_DEFAULTS.maxWebhookAttempts;
  const timeoutMs = opts.webhookTimeoutMs ?? WORKER_DEFAULTS.webhookTimeoutMs;
  const fetchImpl = opts.fetchImpl ?? fetch;

  const claimed = await prisma.$transaction(async (tx) => {
    const found = await tx.webhookDelivery.findMany<{
      id: string;
      targetUrl: string;
      payload: unknown;
      attempts: number;
    }>({
      where: {
        status: 'PENDING',
        ...(opts.webhookEventTypePrefix
          ? { eventType: { startsWith: opts.webhookEventTypePrefix } }
          : {}),
      },
      orderBy: { createdAt: 'asc' },
      take: opts.batchSize ?? WORKER_DEFAULTS.batchSize,
    });

    for (const delivery of found) {
      await tx.webhookDelivery.update({
        where: { id: delivery.id },
        data: { attempts: { increment: 1 } },
      });
    }
    return found;
  });

  const stats = {
    webhooksClaimed: claimed.length,
    webhooksSuccess: 0,
    webhooksFailed: 0,
    webhooksGivenUp: 0,
  };

  for (const delivery of claimed) {
    const attempt = delivery.attempts + 1;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      let response: Response;
      try {
        response = await fetchImpl(delivery.targetUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: delivery.payload != null ? JSON.stringify(delivery.payload) : '{}',
          signal: controller.signal,
        });
      } finally {
        clearTimeout(timer);
      }

      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      await prisma.webhookDelivery.update({
        where: { id: delivery.id },
        data: { status: 'SUCCESS', lastError: null, deliveredAt: new Date() },
      });
      stats.webhooksSuccess += 1;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);

      if (attempt >= maxAttempts) {
        await prisma.webhookDelivery.update({
          where: { id: delivery.id },
          data: { status: 'GIVEN_UP', lastError: message },
        });
        stats.webhooksGivenUp += 1;
      } else {
        await prisma.webhookDelivery.update({
          where: { id: delivery.id },
          data: { status: 'PENDING', lastError: message },
        });
        stats.webhooksFailed += 1;
      }
    }
  }

  return stats;
}

export async function runOnce(opts: RunOptions): Promise<RunSummary> {
  const [tasks, webhooks] = await Promise.all([processTasks(opts), processWebhooks(opts)]);
  return { ...tasks, ...webhooks };
}

function sleep(ms: number, interrupted: () => boolean): Promise<void> {
  return new Promise((resolve) => {
    const started = Date.now();
    const timer = setInterval(() => {
      if (interrupted() || Date.now() - started >= ms) {
        clearInterval(timer);
        resolve();
      }
    }, 200);
  });
}

/**
 * Boucle du worker : scheduler → tâches → webhooks → pause.
 * Les signaux d'arrêt sont branchés par l'appelant via `shouldContinue`.
 */
export async function runLoop(opts: RunOptions): Promise<void> {
  const intervalMs = opts.intervalMs ?? WORKER_DEFAULTS.intervalMs;
  const logger = opts.logger ?? (() => {});
  const shouldContinue = opts.shouldContinue ?? (() => true);

  const schedulerDeps: SchedulerDeps = {
    prisma: opts.prisma,
    now: opts.now,
    batchSize: opts.batchSize,
    relanceAfterDays: opts.relanceAfterDays,
    maxReminderCount: opts.maxReminderCount,
    paymentReminderAfterDays: opts.paymentReminderAfterDays,
    upcomingWindowDays: opts.upcomingWindowDays,
    finishedWindowDays: opts.finishedWindowDays,
  };

  while (shouldContinue()) {
    try {
      const scheduled = opts.scheduler ? await opts.scheduler(schedulerDeps) : 0;
      const summary = await runOnce(opts);
      logger(
        `Cycle : ${scheduled} planifiée(s), ` +
          `${summary.tasksClaimed} tâche(s) (${summary.tasksSuccess} OK / ${summary.tasksFailed} échecs / ` +
          `${summary.tasksGivenUp} abandons), ${summary.webhooksClaimed} webhook(s) ` +
          `(${summary.webhooksSuccess} OK / ${summary.webhooksFailed} échecs / ${summary.webhooksGivenUp} abandons).`,
      );
    } catch (err) {
      logger(`Erreur de cycle : ${err instanceof Error ? err.message : String(err)}`);
    }
    await sleep(intervalMs, () => !shouldContinue());
  }

  await opts.prisma.$disconnect?.();
}
