import { describe, it, expect, vi, beforeEach } from 'vitest';
import { recordAudit, createNotification, enqueueTask } from '@/lib/transverse';

const { mocks } = vi.hoisted(() => ({
  mocks: {
    auditLog: { create: vi.fn() },
    notification: { create: vi.fn() },
    task: { create: vi.fn() },
  },
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    auditLog: mocks.auditLog,
    notification: mocks.notification,
    task: mocks.task,
  },
}));

describe('transverse helpers', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('recordAudit creates an audit log entry', async () => {
    mocks.auditLog.create.mockResolvedValue({ id: 'a1' });
    await recordAudit({
      action: 'CREATE',
      entityType: 'Student',
      entityId: 's1',
      userId: 'u1',
      newValues: { firstName: 'Camille' },
    });
    expect(mocks.auditLog.create).toHaveBeenCalledWith({
      data: {
        action: 'CREATE',
        entityType: 'Student',
        entityId: 's1',
        userId: 'u1',
        oldValues: undefined,
        newValues: { firstName: 'Camille' },
        ip: undefined,
      },
    });
  });

  it('createNotification creates a notification for a user', async () => {
    mocks.notification.create.mockResolvedValue({ id: 'n1' });
    await createNotification({
      userId: 'u1',
      type: 'ENROLLMENT_VALIDATED',
      title: 'Inscription validée',
      link: '/enrollments/e1',
    });
    expect(mocks.notification.create).toHaveBeenCalledWith({
      data: {
        userId: 'u1',
        type: 'ENROLLMENT_VALIDATED',
        title: 'Inscription validée',
        link: '/enrollments/e1',
      },
    });
  });

  it('enqueueTask queues a PENDING task with optional runAt', async () => {
    mocks.task.create.mockResolvedValue({ id: 't1' });
    const runAt = new Date('2026-01-01T00:00:00Z');
    await enqueueTask({ type: 'INVOICE_REMINDER', payload: { invoiceId: 'i1' }, runAt, createdById: 'u1' });
    expect(mocks.task.create).toHaveBeenCalledWith({
      data: {
        type: 'INVOICE_REMINDER',
        payload: { invoiceId: 'i1' },
        status: 'PENDING',
        nextRunAt: runAt,
        createdById: 'u1',
      },
    });
  });
});
