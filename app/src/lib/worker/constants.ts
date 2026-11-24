export const WORKER_DEFAULTS = {
  intervalMs: 15_000,
  batchSize: 20,
  maxTaskAttempts: 5,
  maxWebhookAttempts: 5,
  taskStaleMs: 5 * 60_000,
  webhookTimeoutMs: 10_000,
  backoffBaseMs: 60_000,
  backoffMaxMs: 24 * 60 * 60_000,
  relanceAfterDays: 3,
  maxReminderCount: 3,
  paymentReminderAfterDays: 2,
  upcomingWindowDays: 5,
  finishedWindowDays: 2,
} as const;

export function backoffMs(
  attempts: number,
  baseMs = WORKER_DEFAULTS.backoffBaseMs,
  maxMs = WORKER_DEFAULTS.backoffMaxMs,
): number {
  const exponent = Math.max(0, attempts - 1);
  return Math.min(baseMs * 2 ** exponent, maxMs);
}
