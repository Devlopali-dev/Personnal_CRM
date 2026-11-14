import 'server-only';
import { prisma } from '@/lib/db';
import type { Prisma } from '@prisma/client';

type AuditInput = {
  userId?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Prisma.InputJsonValue;
  newValues?: Prisma.InputJsonValue;
  ip?: string | null;
};

export async function recordAudit(input: AuditInput) {
  return prisma.auditLog.create({ data: input });
}

type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  link?: string;
};

export async function createNotification(input: NotificationInput) {
  return prisma.notification.create({ data: input });
}

type EnqueueTaskInput = {
  type: string;
  payload?: Prisma.InputJsonValue;
  runAt?: Date;
  createdById?: string | null;
};

export async function enqueueTask(input: EnqueueTaskInput) {
  return prisma.task.create({
    data: {
      type: input.type,
      payload: input.payload,
      status: 'PENDING',
      nextRunAt: input.runAt ?? null,
      createdById: input.createdById,
    },
  });
}

export async function markTaskSucceeded(id: string) {
  return prisma.task.update({ where: { id }, data: { status: 'SUCCESS' } });
}

export async function markTaskFailed(id: string, error: string) {
  return prisma.task.update({
    where: { id },
    data: { status: 'FAILED', lastError: error },
  });
}
