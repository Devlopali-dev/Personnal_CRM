import { describe, it, expect, vi, beforeEach } from 'vitest';

const { mocks } = vi.hoisted(() => ({
  mocks: {
    order: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    student: {
      findFirst: vi.fn(),
      create: vi.fn(),
    },
    requirePermission: vi.fn(),
    logAudit: vi.fn(),
    getSetting: vi.fn(),
    revalidatePath: vi.fn(),
  },
}));

vi.mock('@/lib/db', () => ({
  prisma: {
    order: mocks.order,
    student: mocks.student,
    externalIntegration: { findFirst: vi.fn(), update: vi.fn(), create: vi.fn() },
    externalEvent: { create: vi.fn(), updateMany: vi.fn() },
  },
}));
vi.mock('@/lib/auth', () => ({ requirePermission: mocks.requirePermission }));
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }));
vi.mock('@/lib/settings', () => ({ getSetting: mocks.getSetting }));
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));

import { createStudentForOrder } from '@/app/actions/thrivecart';

function formData(input: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(input)) fd.append(key, value);
  return fd;
}

describe('createStudentForOrder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.requirePermission.mockResolvedValue(undefined);
  });

  it('crée l’élève et rapproche la commande quand l’email est libre', async () => {
    mocks.order.findUnique.mockResolvedValue({ id: 'o1', studentId: null, externalId: 'TC-1' });
    mocks.student.findFirst.mockResolvedValue(null);
    mocks.student.create.mockResolvedValue({
      id: 's1',
      firstName: 'Jean',
      lastName: 'Dupont',
      email: 'jean@example.com',
    });
    mocks.order.update.mockResolvedValue({ id: 'o1', studentId: 's1' });

    const result = await createStudentForOrder(
      undefined,
      formData({
        orderId: 'o1',
        firstName: ' Jean ',
        lastName: ' Dupont ',
        email: 'jean@example.com',
      }),
    );

    expect(mocks.requirePermission).toHaveBeenCalledWith('student.write');
    expect(mocks.requirePermission).toHaveBeenCalledWith('billing.write');
    expect(mocks.student.create).toHaveBeenCalledWith({
      data: { firstName: 'Jean', lastName: 'Dupont', email: 'jean@example.com' },
    });
    expect(mocks.order.update).toHaveBeenCalledWith({
      where: { id: 'o1' },
      data: { studentId: 's1' },
    });
    expect(mocks.logAudit).toHaveBeenCalledTimes(2);
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/billing/orders');
    expect(result).toEqual({ success: true });
  });

  it('refuse la création si un étudiant non archivé possède déjà cet email', async () => {
    mocks.order.findUnique.mockResolvedValue({ id: 'o1', studentId: null, externalId: 'TC-1' });
    mocks.student.findFirst.mockResolvedValue({
      id: 'sX',
      firstName: 'Jean',
      lastName: 'Dupont',
      email: 'jean@example.com',
    });

    const result = await createStudentForOrder(
      undefined,
      formData({
        orderId: 'o1',
        firstName: 'Jean',
        lastName: 'Dupont',
        email: 'jean@example.com',
      }),
    );

    expect(result.formError).toContain('Un étudiant existe déjà');
    expect(mocks.student.create).not.toHaveBeenCalled();
    expect(mocks.order.update).not.toHaveBeenCalled();
  });

  it('renvoie une erreur de validation si le prénom est absent', async () => {
    const result = await createStudentForOrder(
      undefined,
      formData({
        orderId: 'o1',
        firstName: ' ',
        lastName: 'Dupont',
        email: 'jean@example.com',
      }),
    );

    expect(result.formError).toBe('Prénom requis');
    expect(mocks.order.findUnique).not.toHaveBeenCalled();
  });
});
