import { describe, it, expect, vi, beforeEach } from 'vitest';
import { backoffMs, WORKER_DEFAULTS } from '@/lib/worker/constants';
import { processTasks, processWebhooks, runOnce } from '@/lib/worker/runner';
import { questionnaireRelance, thrivecartOrderSync, thrivecartOrderRefresh, sessionUpcoming, sessionFinished } from '@/lib/worker/handlers';
import {
  scheduleQuestionnaireRelances,
  scheduleSessionUpcoming,
  scheduleSessionFinished,
} from '@/lib/worker/scheduler';
import type { PrismaLike, TaskHandler } from '@/lib/worker/types';

vi.mock('@/lib/settings', () => ({
  getSetting: async (key: string) => process.env[key] ?? '',
}));

type Row = Record<string, unknown> & { id: string };

function clone<T extends Row>(row: T): T {
  return { ...row };
}

function matches(record: Row, where: Record<string, unknown> | undefined): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (key === 'OR') {
      const ors = cond as Array<Record<string, unknown>>;
      if (!ors.some((w) => matches(record, w))) return false;
      continue;
    }
    const actual = record[key];
    if (key === 'payload' && cond && typeof cond === 'object' && !Array.isArray(cond)) {
      const payloadCond = cond as Record<string, unknown>;
      if ('path' in payloadCond && 'equals' in payloadCond) {
        const path = payloadCond.path as string[];
        const equals = payloadCond.equals;
        const value = path.reduce<unknown>((acc, p) => (acc as Row | undefined)?.[p], actual);
        if (value !== equals) return false;
        continue;
      }
    }
    if (cond && typeof cond === 'object' && !(cond instanceof Date) && !Array.isArray(cond)) {
      const op = cond as Record<string, unknown>;
      const insensitive = op.mode === 'insensitive';
      if ('in' in op) {
        if (!(op.in as unknown[]).includes(actual)) return false;
        continue;
      }
      if ('contains' in op) {
        if (typeof actual !== 'string') return false;
        const needle = String(op.contains);
        const hay = insensitive ? actual.toLowerCase() : actual;
        if (!hay.includes(insensitive ? needle.toLowerCase() : needle)) return false;
        continue;
      }
      if ('equals' in op) {
        if (insensitive) {
          if (String(actual ?? '').toLowerCase() !== String(op.equals).toLowerCase()) return false;
        } else if (actual !== op.equals) {
          return false;
        }
        continue;
      }
      if ('not' in op) {
        if (actual === op.not) return false;
        continue;
      }
      if ('startsWith' in op) {
        if (typeof actual !== 'string' || !actual.startsWith(op.startsWith as string)) return false;
        continue;
      }
      const actualNum = actual as number | Date;
      if ('lt' in op && !((actualNum as number) < (op.lt as number))) return false;
      if ('lte' in op && !((actualNum as number) <= (op.lte as number))) return false;
      if ('gt' in op && !((actualNum as number) > (op.gt as number))) return false;
      if ('gte' in op && !((actualNum as number) >= (op.gte as number))) return false;
      continue;
    }
    if (actual !== cond) return false;
  }
  return true;
}

function applyData(row: Row, data: Record<string, unknown>): Row {
  const next: Row = { ...row };
  for (const [k, v] of Object.entries(data ?? {})) {
    if (v && typeof v === 'object' && !Array.isArray(v) && !(v instanceof Date)) {
      const op = v as Record<string, unknown>;
      if ('increment' in op) {
        next[k] = (next[k] as number) + (op.increment as number);
        continue;
      }
      if ('deleteMany' in op) continue;
    }
    next[k] = v;
  }
  return next;
}

function createFakeDb(initial: Record<string, Row[]> = {}) {
  const store: Record<string, Row[]> = {
    task: [],
    webhookDelivery: [],
    emailLog: [],
    questionnaireResponse: [],
    student: [],
    order: [],
    payment: [],
    refund: [],
    externalEvent: [],
    trainingSession: [],
    trainingSurvey: [],
    questionnaireVersion: [],
  };
  for (const [model, rows] of Object.entries(initial)) {
    store[model] = rows.map(clone);
  }
  let counter = 0;
  const nextId = () => `id_${++counter}`;

  function findRows(model: string, args: Record<string, unknown>): Row[] {
    const { where, orderBy, take } = args as {
      where?: Record<string, unknown>;
      orderBy?: Record<string, string> | Array<Record<string, string>>;
      take?: number;
    };
    let rows = (store[model] ?? []).filter((r) => matches(r, where));
    if (orderBy) {
      const sorters = Array.isArray(orderBy) ? orderBy : [orderBy];
      rows = [...rows].sort((a, b) => {
        for (const s of sorters) {
          for (const [key, dir] of Object.entries(s)) {
            const av = a[key] as number | string | Date;
            const bv = b[key] as number | string | Date;
            if (av === bv) continue;
            const cmp = av < bv ? -1 : 1;
            return dir === 'asc' ? cmp : -cmp;
          }
        }
        return 0;
      });
    }
    if (typeof take === 'number') rows = rows.slice(0, take);
    return rows.map(clone);
  }

  function updateById(model: string, where: Record<string, unknown>, data: Record<string, unknown>): Row {
    const rows = store[model] ?? [];
    const row = rows.find((r) => r.id === where.id);
    if (!row) throw new Error(`${model} introuvable (${where.id}).`);
    Object.assign(row, applyData(row, data), { updatedAt: new Date() });
    return clone(row);
  }

  function updateMany(model: string, where: Record<string, unknown>, data: Record<string, unknown>) {
    const rows = store[model] ?? [];
    let count = 0;
    for (const row of rows) {
      if (matches(row, where)) {
        Object.assign(row, applyData(row, data), { updatedAt: new Date() });
        count += 1;
      }
    }
    return { count };
  }

  const prisma = {
    async $transaction<T>(fn: (tx: typeof prisma) => Promise<T>): Promise<T> {
      return fn(prisma);
    },
    async $disconnect() {},
    task: {
      findMany: (args: Record<string, unknown>) => findRows('task', args),
      findFirst: async (args: Record<string, unknown>) => findRows('task', args)[0] ?? null,
      create: (args: Record<string, unknown>) => {
        const row = {
          id: nextId(),
          status: 'PENDING',
          attempts: 0,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...((args as { data?: Row }).data ?? {}),
        };
        (store.task ??= []).push(row);
        return clone(row);
      },
      update: (args: Record<string, unknown>) =>
        updateById('task', (args as { where: Record<string, unknown> }).where, (args as { data: Record<string, unknown> }).data),
      updateMany: (args: Record<string, unknown>) =>
        updateMany('task', (args as { where: Record<string, unknown> }).where, (args as { data: Record<string, unknown> }).data),
    },
    webhookDelivery: {
      findMany: (args: Record<string, unknown>) => findRows('webhookDelivery', args),
      update: (args: Record<string, unknown>) =>
        updateById('webhookDelivery', (args as { where: Record<string, unknown> }).where, (args as { data: Record<string, unknown> }).data),
      updateMany: (args: Record<string, unknown>) =>
        updateMany('webhookDelivery', (args as { where: Record<string, unknown> }).where, (args as { data: Record<string, unknown> }).data),
    },
    emailLog: {
      create: (args: Record<string, unknown>) => {
        const row = { id: nextId(), createdAt: new Date(), ...((args as { data?: Row }).data ?? {}) };
        (store.emailLog ??= []).push(row);
        return clone(row);
      },
    },
    questionnaireResponse: {
      findMany: (args: Record<string, unknown>) => findRows('questionnaireResponse', args),
      findUnique: (args: Record<string, unknown>) => {
        const where = (args as { where: Record<string, unknown> }).where ?? {};
        const row = (store.questionnaireResponse ?? []).find((r) =>
          'versionId_studentId' in where
            ? r.versionId === (where.versionId_studentId as { versionId: string }).versionId &&
              r.studentId === (where.versionId_studentId as { studentId: string }).studentId
            : r.id === where.id,
        );
        return row ? clone(row) : null;
      },
      update: (args: Record<string, unknown>) =>
        updateById('questionnaireResponse', (args as { where: Record<string, unknown> }).where, (args as { data: Record<string, unknown> }).data),
      upsert: (args: Record<string, unknown>) => {
        const { where, update, create } = args as {
          where: { versionId_studentId: { versionId: string; studentId: string } };
          update: Record<string, unknown>;
          create: Row;
        };
        const existing = (store.questionnaireResponse ?? []).find(
          (r) =>
            r.versionId === where.versionId_studentId.versionId && r.studentId === where.versionId_studentId.studentId,
        );
        if (existing) {
          Object.assign(existing, applyData(existing, update), { updatedAt: new Date() });
          return clone(existing);
        }
        const { id, ...rest } = create;
        const row = { id, createdAt: new Date(), updatedAt: new Date(), ...rest };
        (store.questionnaireResponse ??= []).push(row);
        return clone(row);
      },
    },
    student: {
      findFirst: async (args: Record<string, unknown>) => findRows('student', args)[0] ?? null,
      findMany: (args: Record<string, unknown>) => findRows('student', args),
      update: (args: Record<string, unknown>) =>
        updateById('student', (args as { where: Record<string, unknown> }).where, (args as { data: Record<string, unknown> }).data),
    },
    order: {
      findUnique: async (args: Record<string, unknown>) =>
        (store.order ?? []).find((r) => {
          const where = (args as { where: Record<string, unknown> }).where;
          return where && 'externalId' in where ? r.externalId === where.externalId : r.id === where?.id;
        }) ?? null,
      create: (args: Record<string, unknown>) => {
        const row = {
          id: nextId(),
          status: 'PENDING',
          currency: 'EUR',
          createdAt: new Date(),
          ...((args as { data?: Row }).data ?? {}),
        };
        (store.order ??= []).push(row);
        return clone(row);
      },
      update: (args: Record<string, unknown>) =>
        updateById('order', (args as { where: Record<string, unknown> }).where, (args as { data: Record<string, unknown> }).data),
    },
    payment: {
      findFirst: async (args: Record<string, unknown>) => findRows('payment', args)[0] ?? null,
      create: (args: Record<string, unknown>) => {
        const row = { id: nextId(), createdAt: new Date(), ...((args as { data?: Row }).data ?? {}) };
        (store.payment ??= []).push(row);
        return clone(row);
      },
    },
    refund: {
      findFirst: async (args: Record<string, unknown>) => findRows('refund', args)[0] ?? null,
      create: (args: Record<string, unknown>) => {
        const row = { id: nextId(), createdAt: new Date(), ...((args as { data?: Row }).data ?? {}) };
        (store.refund ??= []).push(row);
        return clone(row);
      },
    },
    externalEvent: {
      updateMany: (args: Record<string, unknown>) =>
        updateMany('externalEvent', (args as { where: Record<string, unknown> }).where, (args as { data: Record<string, unknown> }).data),
    },
    trainingSession: {
      findMany: (args: Record<string, unknown>) => findRows('trainingSession', args),
      findUnique: async (args: Record<string, unknown>) => findRows('trainingSession', args)[0] ?? null,
    },
    trainingSurvey: {
      findMany: (args: Record<string, unknown>) => findRows('trainingSurvey', args),
    },
    questionnaireVersion: {
      findFirst: async (args: Record<string, unknown>) => findRows('questionnaireVersion', args)[0] ?? null,
    },
  } as unknown as PrismaLike;

  return { prisma, store };
}

const NOW = new Date('2025-01-15T10:00:00.000Z');

const okEmail = vi.fn(async () => ({ ok: true as const, externalId: 'ext_1' }));
const failEmail = vi.fn(async () => ({ ok: false as const, error: 'SMTP down' }));

describe('backoffMs', () => {
  it('suit une progression exponentielle plafonnée', () => {
    expect(backoffMs(1, 60_000, 24 * 60 * 60_000)).toBe(60_000);
    expect(backoffMs(2, 60_000, 24 * 60 * 60_000)).toBe(120_000);
    expect(backoffMs(3, 60_000, 24 * 60 * 60_000)).toBe(240_000);
    expect(backoffMs(12, 60_000, 24 * 60 * 60_000)).toBe(24 * 60 * 60_000);
    expect(backoffMs(1)).toBe(WORKER_DEFAULTS.backoffBaseMs);
  });
});

describe('processTasks', () => {
  beforeEach(() => {
    okEmail.mockClear();
    failEmail.mockClear();
  });

  it('exécute un handler et marque la tâche SUCCESS', async () => {
    const { prisma, store } = createFakeDb({
      task: [
        {
          id: 't1',
          type: 'questionnaire.relance',
          payload: { responseId: 'resp1' },
          status: 'PENDING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
      questionnaireResponse: [
        {
          id: 'resp1',
          versionId: 'v1',
          studentId: 's1',
          status: 'SENT',
          secureToken: 'tok123',
          sentAt: new Date('2025-01-01T00:00:00.000Z'),
          reminderCount: 0,
          student: { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' },
          version: { questionnaire: { name: 'Satisfaction' } },
        },
      ],
    });

    const stats = await processTasks({ prisma, now: () => NOW, sendEmail: okEmail, appUrl: 'https://app.test' });

    expect(stats.tasksClaimed).toBe(1);
    expect(stats.tasksSuccess).toBe(1);
    expect(okEmail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'jean@example.com', subject: 'Relance — Satisfaction' }),
    );
    const log = store.emailLog[0];
    expect(log).toMatchObject({ toEmail: 'jean@example.com', status: 'SENT', studentId: 's1' });
    expect(store.task[0].status).toBe('SUCCESS');
    expect(store.questionnaireResponse[0].reminderCount).toBe(1);
  });

  it('reprend une tâche RUNNING devenue obsolète puis la traite', async () => {
    const { prisma, store } = createFakeDb({
      task: [
        {
          id: 't1',
          type: 'questionnaire.relance',
          payload: { responseId: 'resp1' },
          status: 'RUNNING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
      questionnaireResponse: [
        {
          id: 'resp1',
          versionId: 'v1',
          studentId: 's1',
          status: 'SENT',
          secureToken: 'tok123',
          sentAt: new Date('2025-01-01T00:00:00.000Z'),
          reminderCount: 0,
          student: { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' },
          version: { questionnaire: { name: 'Satisfaction' } },
        },
      ],
    });

    const stats = await processTasks({
      prisma,
      now: () => NOW,
      taskStaleMs: 5 * 60_000,
      sendEmail: okEmail,
      appUrl: 'https://app.test',
    });

    expect(stats.tasksClaimed).toBe(1);
    expect(stats.tasksSuccess).toBe(1);
    expect(store.task[0].status).toBe('SUCCESS');
  });

  it('en cas d’échec, programme une nouvelle tentative avec backoff', async () => {
    const { prisma, store } = createFakeDb({
      task: [
        {
          id: 't1',
          type: 'questionnaire.relance',
          payload: { responseId: 'resp1' },
          status: 'PENDING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
      questionnaireResponse: [
        {
          id: 'resp1',
          versionId: 'v1',
          studentId: 's1',
          status: 'SENT',
          secureToken: 'tok123',
          sentAt: new Date('2025-01-01T00:00:00.000Z'),
          reminderCount: 0,
          student: { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' },
          version: { questionnaire: { name: 'Satisfaction' } },
        },
      ],
    });

    const stats = await processTasks({ prisma, now: () => NOW, sendEmail: failEmail, appUrl: 'https://app.test' });

    expect(stats.tasksFailed).toBe(1);
    expect(store.task[0].status).toBe('FAILED');
    expect(store.task[0].attempts).toBe(1);
    expect(store.task[0].lastError).toBe('Échec de l\u2019envoi de la relance : SMTP down');
    expect(store.task[0].nextRunAt).toBeInstanceOf(Date);
    expect((store.task[0].nextRunAt as Date).getTime()).toBe(NOW.getTime() + 60_000);
  });

  it('abandonne une tâche après le nombre maximal de tentatives', async () => {
    const throwing = vi.fn(async () => {
      throw new Error('boom');
    });
    const { prisma, store } = createFakeDb({
      task: [
        {
          id: 't1',
          type: 'custom.type',
          payload: { a: 1 },
          status: 'PENDING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
    });

    const stats = await processTasks({
      prisma,
      now: () => NOW,
      maxTaskAttempts: 1,
      handlers: { 'custom.type': throwing as TaskHandler },
    });

    expect(stats.tasksGivenUp).toBe(1);
    expect(store.task[0].status).toBe('GIVEN_UP');
    expect(store.task[0].attempts).toBe(1);
    expect(store.task[0].lastError).toBe('boom');
  });

  it('marque FAILED une tâche dont le type est inconnu', async () => {
    const { prisma, store } = createFakeDb({
      task: [
        {
          id: 't1',
          type: 'unknown.type',
          payload: {},
          status: 'PENDING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
    });

    const stats = await processTasks({ prisma, now: () => NOW, handlers: {} });

    expect(stats.tasksFailed).toBe(1);
    expect(store.task[0].status).toBe('FAILED');
    expect(store.task[0].lastError).toContain('Aucun handler');
  });

  it('ne réclame que les tâches dont le type commence par le préfixe configuré', async () => {
    const { prisma, store } = createFakeDb({
      task: [
        {
          id: 't1',
          type: 'export.invoices.2025',
          payload: {},
          status: 'PENDING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
        {
          id: 't2',
          type: 'export.students',
          payload: {},
          status: 'PENDING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
    });

    const stats = await processTasks({ prisma, now: () => NOW, taskTypePrefix: 'export.invoices.' });

    expect(stats.tasksClaimed).toBe(1);
    expect(stats.tasksFailed).toBe(1);
    expect(store.task[0].status).toBe('FAILED');
    expect(store.task[1].status).toBe('PENDING');
  });

  it('ne reprend que les tâches RUNNING obsolètes correspondant au préfixe', async () => {
    const { prisma, store } = createFakeDb({
      task: [
        {
          id: 't1',
          type: 'export.invoices.2025',
          payload: {},
          status: 'RUNNING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
        {
          id: 't2',
          type: 'export.students',
          payload: {},
          status: 'RUNNING',
          attempts: 0,
          nextRunAt: null,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
          updatedAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
    });

    const stats = await processTasks({
      prisma,
      now: () => NOW,
      taskTypePrefix: 'export.invoices.',
      taskStaleMs: 5 * 60_000,
    });

    expect(stats.tasksClaimed).toBe(1);
    expect(store.task[0].status).toBe('FAILED');
    expect(store.task[1].status).toBe('RUNNING');
  });
});

describe('processWebhooks', () => {
  it('envoie le payload en POST et marque SUCCESS', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true }));
    const { prisma, store } = createFakeDb({
      webhookDelivery: [
        {
          id: 'w1',
          eventType: 'enrollment.created',
          targetUrl: 'https://hook.test/eco',
          payload: { a: 1 },
          status: 'PENDING',
          attempts: 0,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
    });

    const stats = await processWebhooks({ prisma, now: () => NOW, fetchImpl: fetchImpl as unknown as typeof fetch });

    expect(stats.webhooksClaimed).toBe(1);
    expect(stats.webhooksSuccess).toBe(1);
    expect(fetchImpl).toHaveBeenCalledWith(
      'https://hook.test/eco',
      expect.objectContaining({ method: 'POST', body: '{"a":1}' }),
    );
    expect(store.webhookDelivery[0].status).toBe('SUCCESS');
    expect(store.webhookDelivery[0].attempts).toBe(1);
  });

  it('en cas de réponse HTTP en erreur, repasse en PENDING pour nouvelle tentative', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 500 }));
    const { prisma, store } = createFakeDb({
      webhookDelivery: [
        {
          id: 'w1',
          eventType: 'enrollment.created',
          targetUrl: 'https://hook.test/eco',
          payload: {},
          status: 'PENDING',
          attempts: 0,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
    });

    const stats = await processWebhooks({ prisma, now: () => NOW, fetchImpl: fetchImpl as unknown as typeof fetch });

    expect(stats.webhooksFailed).toBe(1);
    expect(store.webhookDelivery[0].status).toBe('PENDING');
    expect(store.webhookDelivery[0].lastError).toBe('HTTP 500');
  });

  it('abandonne après le nombre maximal de tentatives', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 500 }));
    const { prisma, store } = createFakeDb({
      webhookDelivery: [
        {
          id: 'w1',
          eventType: 'enrollment.created',
          targetUrl: 'https://hook.test/eco',
          payload: {},
          status: 'PENDING',
          attempts: 4,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
    });

    const stats = await processWebhooks({
      prisma,
      now: () => NOW,
      maxWebhookAttempts: 5,
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(stats.webhooksGivenUp).toBe(1);
    expect(store.webhookDelivery[0].status).toBe('GIVEN_UP');
    expect(store.webhookDelivery[0].attempts).toBe(5);
  });

  it('ne réclame que les webhooks dont l’événement commence par le préfixe configuré', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true }));
    const { prisma, store } = createFakeDb({
      webhookDelivery: [
        {
          id: 'w1',
          eventType: 'order.created',
          targetUrl: 'https://hook.test/eco',
          payload: { a: 1 },
          status: 'PENDING',
          attempts: 0,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
        },
        {
          id: 'w2',
          eventType: 'invoice.sent',
          targetUrl: 'https://hook.test/eco',
          payload: { b: 2 },
          status: 'PENDING',
          attempts: 0,
          lastError: null,
          createdAt: new Date('2025-01-10T00:00:00.000Z'),
        },
      ],
    });

    const stats = await processWebhooks({
      prisma,
      now: () => NOW,
      webhookEventTypePrefix: 'order.',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(stats.webhooksClaimed).toBe(1);
    expect(stats.webhooksSuccess).toBe(1);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(store.webhookDelivery[0].status).toBe('SUCCESS');
    expect(store.webhookDelivery[1].status).toBe('PENDING');
  });
});

describe('handlers', () => {
  beforeEach(() => {
    okEmail.mockClear();
    failEmail.mockClear();
  });

  it('questionnaireRelance saute les réponses déjà COMPLETED', async () => {
    const { prisma, store } = createFakeDb({
      questionnaireResponse: [
        {
          id: 'resp1',
          versionId: 'v1',
          studentId: 's1',
          status: 'COMPLETED',
          secureToken: 'tok123',
          sentAt: new Date(),
          reminderCount: 1,
          student: { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' },
          version: { questionnaire: { name: 'Satisfaction' } },
        },
      ],
    });

    await questionnaireRelance(
      { type: 'questionnaire.relance', payload: { responseId: 'resp1' } } as never,
      { prisma, sendEmail: okEmail, appUrl: 'https://app.test', emailFrom: 'x@y.z' },
    );

    expect(okEmail).not.toHaveBeenCalled();
    expect(store.emailLog).toHaveLength(0);
  });

  it('thrivecartOrderSync applique une commande et marque l’événement PROCESSED', async () => {
    const { prisma, store } = createFakeDb({
      externalEvent: [
        {
          id: 'evt1',
          integrationId: 'int1',
          externalEventId: 'order:ORD-1',
          type: 'thrivecart.order',
          status: 'RECEIVED',
          payload: {},
          attempts: 0,
        },
      ],
      student: [
        { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'JEAN@example.com' },
      ],
    });

    await thrivecartOrderSync(
      {
        type: 'thrivecart.order.sync',
        payload: {
          integrationId: 'int1',
          externalEventId: 'order:ORD-1',
          kind: 'order',
          order: {
            externalId: 'ORD-1',
            email: 'jean@example.com',
            amountCents: 125_000,
            currency: 'EUR',
            status: 'PAID',
            productName: 'React Avancé',
          },
        },
      } as never,
      { prisma, sendEmail: okEmail, appUrl: 'https://app.test', emailFrom: 'x@y.z' },
    );

    expect(store.order).toHaveLength(1);
    expect(store.order[0]).toMatchObject({ externalId: 'ORD-1', status: 'PAID', studentId: 's1' });
    expect(store.payment).toHaveLength(1);
    expect(store.payment[0]).toMatchObject({ orderId: store.order[0].id, method: 'THRIVECART' });
    expect(store.externalEvent[0].status).toBe('PROCESSED');
  });

  it('thrivecartOrderSync marque l’événement FAILED quand la commande est inconnue', async () => {
    const { prisma, store } = createFakeDb({
      externalEvent: [
        {
          id: 'evt1',
          integrationId: 'int1',
          externalEventId: 'refund:ORD-99',
          type: 'thrivecart.refund',
          status: 'RECEIVED',
          payload: {},
          attempts: 0,
        },
      ],
    });

    await expect(
      thrivecartOrderSync(
        {
          type: 'thrivecart.order.sync',
          payload: {
            integrationId: 'int1',
            externalEventId: 'refund:ORD-99',
            kind: 'refund',
            refund: { orderId: 'ORD-99', amountCents: 50_000, refundedAt: new Date() },
          },
        } as never,
        { prisma, sendEmail: okEmail, appUrl: 'https://app.test', emailFrom: 'x@y.z' },
      ),
    ).rejects.toThrow('Commande ThriveCart inconnue');

    expect(store.externalEvent[0].status).toBe('FAILED');
    expect(store.externalEvent[0].error).toContain('Commande ThriveCart inconnue');
  });

  it('thrivecartOrderSync applique un statut (status) et marque PROCESSED', async () => {
    const { prisma, store } = createFakeDb({
      externalEvent: [
        {
          id: 'evt1',
          integrationId: 'int1',
          externalEventId: 'wh-1',
          type: 'thrivecart.order_rebill_failed',
          status: 'RECEIVED',
          payload: {},
          attempts: 0,
        },
      ],
      order: [{ id: 'o1', externalId: 'ORD-1', studentId: 's1', amountCents: 49900, currency: 'EUR', status: 'PAID' }],
    });

    await thrivecartOrderSync(
      {
        type: 'thrivecart.order.sync',
        payload: {
          integrationId: 'int1',
          externalEventId: 'wh-1',
          kind: 'status',
          status: { orderId: 'ORD-1', status: 'FAILED' },
        },
      } as never,
      { prisma, sendEmail: okEmail, appUrl: 'https://app.test', emailFrom: 'x@y.z' },
    );

    expect(store.order[0].status).toBe('FAILED');
    expect(store.externalEvent[0].status).toBe('PROCESSED');
  });

  it('thrivecartOrderRefresh récupère la transaction et applique la commande', async () => {
    const apiFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        transactions: [{ order_id: 'ORD-1', amount: 125000, currency: 'EUR', status: 'paid' }],
        meta: { total: 1 },
      }),
    }));
    const originalFetch = globalThis.fetch;
    vi.stubGlobal('fetch', apiFetch);
    vi.stubEnv('THRIVECART_API_KEY', 'key_123');
    try {
      const { prisma, store } = createFakeDb({
        externalEvent: [
          {
            id: 'evt1',
            integrationId: 'int1',
            externalEventId: 'wh-1',
            type: 'thrivecart.order_created',
            status: 'RECEIVED',
            payload: {},
            attempts: 0,
          },
        ],
        student: [{ id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' }],
      });

      await thrivecartOrderRefresh(
        {
          type: 'thrivecart.order.refresh',
          payload: { integrationId: 'int1', externalEventId: 'wh-1', orderId: 'ORD-1' },
        } as never,
        { prisma, sendEmail: okEmail, appUrl: 'https://app.test', emailFrom: 'x@y.z' },
      );

      expect(store.order).toHaveLength(1);
      expect(store.order[0]).toMatchObject({ externalId: 'ORD-1', status: 'PAID' });
      expect(store.externalEvent[0].status).toBe('PROCESSED');
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
      if (originalFetch) globalThis.fetch = originalFetch;
    }
  });

  it('thrivecartOrderRefresh marque FAILED si la transaction est introuvable', async () => {
    const apiFetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ transactions: [], meta: { total: 0 } }),
    }));
    vi.stubGlobal('fetch', apiFetch);
    vi.stubEnv('THRIVECART_API_KEY', 'key_123');
    try {
      const { prisma, store } = createFakeDb({
        externalEvent: [
          {
            id: 'evt1',
            integrationId: 'int1',
            externalEventId: 'wh-1',
            type: 'thrivecart.order_created',
            status: 'RECEIVED',
            payload: {},
            attempts: 0,
          },
        ],
      });

      await expect(
        thrivecartOrderRefresh(
          {
            type: 'thrivecart.order.refresh',
            payload: { integrationId: 'int1', externalEventId: 'wh-1', orderId: 'ORD-X' },
          } as never,
          { prisma, sendEmail: okEmail, appUrl: 'https://app.test', emailFrom: 'x@y.z' },
        ),
      ).rejects.toThrow('Transaction ThriveCart introuvable');

      expect(store.externalEvent[0].status).toBe('FAILED');
      expect(store.externalEvent[0].error).toContain('Transaction ThriveCart introuvable');
    } finally {
      vi.unstubAllGlobals();
      vi.unstubAllEnvs();
    }
  });

  it('sessionUpcoming envoie une convocation à chaque étudiant avec email', async () => {
    const { prisma, store } = createFakeDb({
      trainingSession: [
        {
          id: 'sess1',
          startDate: new Date('2025-01-20T09:00:00.000Z'),
          training: { name: 'React Avancé' },
          enrollments: [
            { id: 'e1', student: { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' } },
            { id: 'e2', student: { id: 's2', firstName: 'Anna', lastName: 'Martin', email: 'anna@example.com' } },
            { id: 'e3', student: null },
          ],
        },
      ],
    });

    await sessionUpcoming(
      { type: 'session.upcoming', payload: { sessionId: 'sess1' } } as never,
      { prisma, sendEmail: okEmail, appUrl: 'https://app.test', emailFrom: 'x@y.z' },
    );

    expect(okEmail).toHaveBeenCalledTimes(2);
    expect(store.emailLog).toHaveLength(2);
    expect(store.emailLog.every((l) => l.status === 'SENT')).toBe(true);
  });

  it('sessionFinished envoie la fin de formation et le questionnaire de satisfaction', async () => {
    const { prisma, store } = createFakeDb({
      trainingSession: [
        {
          id: 'sess1',
          endDate: new Date('2025-01-14T17:00:00.000Z'),
          training: {
            name: 'React Avancé',
            surveys: [{ trigger: 'SATISFACTION_HOT', questionnaireId: 'q1' }],
          },
          enrollments: [
            { id: 'e1', student: { id: 's1', firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' } },
          ],
        },
      ],
      questionnaireVersion: [{ id: 'v1', questionnaireId: 'q1', versionNumber: 1, isCurrent: true }],
    });

    await sessionFinished(
      { type: 'session.finished', payload: { sessionId: 'sess1' } } as never,
      { prisma, sendEmail: okEmail, appUrl: 'https://app.test', emailFrom: 'x@y.z' },
    );

    expect(okEmail).toHaveBeenCalledTimes(2);
    const subjects = (okEmail.mock.calls as unknown as Array<[{ subject: string }]>).map((c) => c[0].subject);
    expect(subjects).toEqual([
      'Formation terminée — React Avancé',
      'Votre avis — React Avancé',
    ]);
    expect(store.emailLog).toHaveLength(2);
    expect(store.questionnaireResponse).toHaveLength(1);
    const response = store.questionnaireResponse[0];
    expect(response).toMatchObject({ versionId: 'v1', studentId: 's1', status: 'SENT' });
    expect(response.secureToken).toBeTruthy();
  });
});

describe('scheduler', () => {
  it('planifie une relance puis déduplique tant qu’elle est PENDING', async () => {
    const { prisma, store } = createFakeDb({
      questionnaireResponse: [
        {
          id: 'resp1',
          versionId: 'v1',
          studentId: 's1',
          status: 'SENT',
          secureToken: 'tok123',
          sentAt: new Date('2025-01-01T00:00:00.000Z'),
          reminderCount: 0,
        },
      ],
    });

    const first = await scheduleQuestionnaireRelances({ prisma, now: () => NOW, relanceAfterDays: 3 });
    expect(first).toBe(1);
    expect(store.task[0]).toMatchObject({ type: 'questionnaire.relance', payload: { responseId: 'resp1' } });

    const second = await scheduleQuestionnaireRelances({ prisma, now: () => NOW, relanceAfterDays: 3 });
    expect(second).toBe(0);
  });

  it('re-planifie une relance une fois la tâche terminée', async () => {
    const { prisma, store } = createFakeDb({
      questionnaireResponse: [
        {
          id: 'resp1',
          versionId: 'v1',
          studentId: 's1',
          status: 'SENT',
          secureToken: 'tok123',
          sentAt: new Date('2025-01-01T00:00:00.000Z'),
          reminderCount: 0,
        },
      ],
    });

    await scheduleQuestionnaireRelances({ prisma, now: () => NOW, relanceAfterDays: 3 });
    store.task[0].status = 'SUCCESS';

    const count = await scheduleQuestionnaireRelances({ prisma, now: () => NOW, relanceAfterDays: 3 });
    expect(count).toBe(1);
    expect(store.task).toHaveLength(2);
  });

  it('ignore les réponses dont le nombre maximal de relances est atteint', async () => {
    const { prisma, store } = createFakeDb({
      questionnaireResponse: [
        {
          id: 'resp1',
          versionId: 'v1',
          studentId: 's1',
          status: 'SENT',
          secureToken: 'tok123',
          sentAt: new Date('2025-01-01T00:00:00.000Z'),
          reminderCount: 3,
        },
      ],
    });

    const count = await scheduleQuestionnaireRelances({
      prisma,
      now: () => NOW,
      relanceAfterDays: 3,
      maxReminderCount: 3,
    });
    expect(count).toBe(0);
    expect(store.task).toHaveLength(0);
  });

  it('planifie les convocations pour les sessions à venir', async () => {
    const { prisma, store } = createFakeDb({
      trainingSession: [
        {
          id: 'sess1',
          status: 'OPEN',
          startDate: new Date('2025-01-18T09:00:00.000Z'),
        },
        {
          id: 'sess2',
          status: 'CANCELLED',
          startDate: new Date('2025-01-19T09:00:00.000Z'),
        },
      ],
    });

    const count = await scheduleSessionUpcoming({ prisma, now: () => NOW, upcomingWindowDays: 5 });
    expect(count).toBe(1);
    expect(store.task[0].payload).toEqual({ sessionId: 'sess1' });
  });

  it('planifie la fin de formation pour les sessions terminées récemment', async () => {
    const { prisma, store } = createFakeDb({
      trainingSession: [
        {
          id: 'sess1',
          status: 'COMPLETED',
          endDate: new Date('2025-01-14T17:00:00.000Z'),
        },
      ],
    });

    const count = await scheduleSessionFinished({ prisma, now: () => NOW, finishedWindowDays: 2 });
    expect(count).toBe(1);
    expect(store.task[0]).toMatchObject({ type: 'session.finished', payload: { sessionId: 'sess1' } });
  });

  it('runOnce agrège les statistiques des tâches et des webhooks', async () => {
    const { prisma } = createFakeDb({});
    const summary = await runOnce({ prisma, now: () => NOW, sendEmail: okEmail, fetchImpl: vi.fn(async () => ({ ok: true })) as unknown as typeof fetch });
    expect(summary).toMatchObject({
      tasksClaimed: 0,
      tasksSuccess: 0,
      tasksFailed: 0,
      tasksGivenUp: 0,
      webhooksClaimed: 0,
      webhooksSuccess: 0,
      webhooksFailed: 0,
      webhooksGivenUp: 0,
    });
  });
});
