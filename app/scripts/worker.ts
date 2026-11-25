import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import type { PrismaLike } from '../src/lib/worker/types';
import { runLoop } from '../src/lib/worker/runner';
import { runSchedulers } from '../src/lib/worker/scheduler';

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://eco:eco@localhost:5432/eco_formation';
const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter }) as unknown as PrismaLike;

function numberFromEnv(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

let shuttingDown = false;
function shutdown() {
  shuttingDown = true;
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

runLoop({
  prisma,
  scheduler: runSchedulers,
  shouldContinue: () => !shuttingDown,
  intervalMs: numberFromEnv(process.env.WORKER_INTERVAL_MS, 15_000),
  batchSize: numberFromEnv(process.env.WORKER_BATCH_SIZE, 20),
  maxTaskAttempts: numberFromEnv(process.env.WORKER_MAX_TASK_ATTEMPTS, 5),
  maxWebhookAttempts: numberFromEnv(process.env.WORKER_MAX_WEBHOOK_ATTEMPTS, 5),
  taskStaleMs: numberFromEnv(process.env.WORKER_TASK_STALE_MS, 300_000),
  taskTypePrefix: process.env.WORKER_TASK_TYPE_PREFIX || undefined,
  webhookEventTypePrefix: process.env.WORKER_EVENT_TYPE_PREFIX || undefined,
  relanceAfterDays: numberFromEnv(process.env.WORKER_RELANCE_AFTER_DAYS, 3),
  maxReminderCount: numberFromEnv(process.env.WORKER_MAX_REMINDER_COUNT, 3),
  paymentReminderAfterDays: numberFromEnv(process.env.WORKER_PAYMENT_REMINDER_AFTER_DAYS, 2),
  upcomingWindowDays: numberFromEnv(process.env.WORKER_UPCOMING_WINDOW_DAYS, 5),
  finishedWindowDays: numberFromEnv(process.env.WORKER_FINISHED_WINDOW_DAYS, 2),
  logger: (msg) => console.log(`[worker] ${new Date().toISOString()} ${msg}`),
})
  .then(() => {
    console.log('[worker] Arrêt propre.');
  })
  .catch((err) => {
    console.error('[worker] Erreur fatale :', err);
    process.exit(1);
  });
