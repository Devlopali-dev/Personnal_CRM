import 'server-only';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { getCurrentUser } from '@/lib/auth';

type AuditInput = {
  action: string;
  entityType: string;
  entityId: string;
  oldValues?: Prisma.InputJsonValue;
  newValues?: Prisma.InputJsonValue;
  studentId?: string;
};

export async function logAudit(input: AuditInput) {
  const user = await getCurrentUser();

  await prisma.auditLog.create({
    data: {
      userId: user?.id ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      oldValues: input.oldValues ?? Prisma.JsonNull,
      newValues: input.newValues ?? Prisma.JsonNull,
      studentId: input.studentId ?? null,
    },
  });
}
