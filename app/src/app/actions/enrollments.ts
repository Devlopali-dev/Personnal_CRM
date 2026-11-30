'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { Prisma } from '@prisma/client';

const EnrollmentSchema = z.object({
  studentId: z.string().trim().min(1, 'Étudiant requis'),
  trainingId: z.string().trim().min(1, 'Formation requise'),
  sessionId: z.string().trim().optional().or(z.literal('')),
  adminStatus: z.enum(['RECEIVED', 'INCOMPLETE', 'AWAITING_FUNDING', 'VALIDATED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
  pedagogicalStatus: z.enum(['NOT_STARTED', 'IN_PROGRESS', 'COMPLETED', 'ABANDONED']),
  financialStatus: z.enum(['UNPAID', 'PARTIALLY_PAID', 'PAID']),
  totalCents: z.string().trim().optional(),
});

const RecordPaymentSchema = z.object({
  enrollmentId: z.string().trim().min(1, 'Inscription requise'),
  amount: z.string().trim().min(1, 'Montant requis'),
  paymentDate: z.string().trim().min(1, 'Date requise'),
  method: z.enum(['BANK_TRANSFER', 'CARD', 'THRIVECART', 'CPF', 'CHECK', 'OTHER']),
  reference: z.string().trim().optional(),
  comment: z.string().trim().optional(),
});

function toCents(value: string | undefined): number | null {
  if (!value) return null;
  const n = Number(value.replace(',', '.'));
  if (!Number.isFinite(n) || n < 0) return null;
  return Math.round(n * 100);
}

function computeFinancialStatus(totalCents: number | null, paidCents: number): 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' {
  if (paidCents <= 0) return 'UNPAID';
  if (totalCents !== null && paidCents >= totalCents) return 'PAID';
  return 'PARTIALLY_PAID';
}

export type EnrollmentFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export type RecordPaymentFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function createEnrollment(
  _prev: EnrollmentFormState | undefined,
  formData: FormData,
): Promise<EnrollmentFormState> {
  await requirePermission('enrollment.write');

  const parsed = EnrollmentSchema.safeParse({
    studentId: formData.get('studentId'),
    trainingId: formData.get('trainingId'),
    sessionId: formData.get('sessionId'),
    adminStatus: formData.get('adminStatus'),
    pedagogicalStatus: formData.get('pedagogicalStatus'),
    financialStatus: formData.get('financialStatus'),
    totalCents: formData.get('totalCents'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const totalCents = toCents(parsed.data.totalCents);
  if (parsed.data.totalCents && totalCents === null) {
    return { errors: { totalCents: ['Montant invalide'] } };
  }

  const sessionId = parsed.data.sessionId || null;

  try {
    const enrollment = await prisma.enrollment.create({
      data: {
        studentId: parsed.data.studentId,
        trainingId: parsed.data.trainingId,
        sessionId,
        trainingSessionId: sessionId,
        adminStatus: parsed.data.adminStatus,
        pedagogicalStatus: parsed.data.pedagogicalStatus,
        financialStatus: parsed.data.financialStatus,
        totalCents,
      },
    });

    await logAudit({
      action: 'create',
      entityType: 'Enrollment',
      entityId: enrollment.id,
      studentId: parsed.data.studentId,
      newValues: {
        studentId: enrollment.studentId,
        trainingId: enrollment.trainingId,
        adminStatus: enrollment.adminStatus,
      },
    });

    revalidatePath('/enrollments');
    redirect(`/enrollments/${enrollment.id}`);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return { formError: 'Cette inscription existe déjà pour cet étudiant / cette session.' };
    }
    throw e;
  }
}

export async function updateEnrollment(
  _prev: EnrollmentFormState | undefined,
  formData: FormData,
): Promise<EnrollmentFormState> {
  await requirePermission('enrollment.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = EnrollmentSchema.safeParse({
    studentId: formData.get('studentId'),
    trainingId: formData.get('trainingId'),
    sessionId: formData.get('sessionId'),
    adminStatus: formData.get('adminStatus'),
    pedagogicalStatus: formData.get('pedagogicalStatus'),
    financialStatus: formData.get('financialStatus'),
    totalCents: formData.get('totalCents'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const totalCents = toCents(parsed.data.totalCents);
  if (parsed.data.totalCents && totalCents === null) {
    return { errors: { totalCents: ['Montant invalide'] } };
  }

  const sessionId = parsed.data.sessionId || null;

  const previous = await prisma.enrollment.findUnique({ where: { id } });

  try {
    await prisma.enrollment.update({
      where: { id },
      data: {
        studentId: parsed.data.studentId,
        trainingId: parsed.data.trainingId,
        sessionId,
        trainingSessionId: sessionId,
        adminStatus: parsed.data.adminStatus,
        pedagogicalStatus: parsed.data.pedagogicalStatus,
        financialStatus: parsed.data.financialStatus,
        totalCents,
      },
    });

    await logAudit({
      action: 'update',
      entityType: 'Enrollment',
      entityId: id,
      studentId: parsed.data.studentId,
      oldValues: previous
        ? { adminStatus: previous.adminStatus, pedagogicalStatus: previous.pedagogicalStatus }
        : undefined,
      newValues: {
        adminStatus: parsed.data.adminStatus,
        pedagogicalStatus: parsed.data.pedagogicalStatus,
      },
    });

    revalidatePath('/enrollments');
    revalidatePath(`/enrollments/${id}`);
    redirect(`/enrollments/${id}`);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      return { formError: 'Cette inscription existe déjà pour cet étudiant / cette session.' };
    }
    throw e;
  }
}

export async function cancelEnrollment(formData: FormData) {
  await requirePermission('enrollment.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.enrollment.findUnique({ where: { id } });
  if (!previous) return;

  await prisma.enrollment.update({
    where: { id },
    data: { adminStatus: 'CANCELLED' },
  });

  await logAudit({
    action: 'cancel',
    entityType: 'Enrollment',
    entityId: id,
    studentId: previous.studentId,
    oldValues: { adminStatus: previous.adminStatus },
    newValues: { adminStatus: 'CANCELLED' },
  });

  revalidatePath('/enrollments');
  revalidatePath(`/enrollments/${id}`);
  redirect('/enrollments');
}

export async function uncancelEnrollment(formData: FormData) {
  await requirePermission('enrollment.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.enrollment.findUnique({ where: { id } });
  if (!previous) return;

  await prisma.enrollment.update({
    where: { id },
    data: { adminStatus: 'RECEIVED' },
  });

  await logAudit({
    action: 'uncancel',
    entityType: 'Enrollment',
    entityId: id,
    studentId: previous.studentId,
    oldValues: { adminStatus: previous.adminStatus },
    newValues: { adminStatus: 'RECEIVED' },
  });

  revalidatePath('/enrollments');
  revalidatePath(`/enrollments/${id}`);
  redirect('/enrollments');
}

export async function recordEnrollmentPayment(
  _prev: RecordPaymentFormState | undefined,
  formData: FormData,
): Promise<RecordPaymentFormState> {
  await requirePermission('billing.write');

  const parsed = RecordPaymentSchema.safeParse({
    enrollmentId: formData.get('enrollmentId'),
    amount: formData.get('amount'),
    paymentDate: formData.get('paymentDate'),
    method: formData.get('method'),
    reference: formData.get('reference'),
    comment: formData.get('comment'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const amountCents = toCents(parsed.data.amount);
  if (amountCents === null || amountCents <= 0) {
    return { errors: { amount: ['Montant invalide'] } };
  }

  const paymentDate = new Date(parsed.data.paymentDate);
  if (Number.isNaN(paymentDate.getTime())) {
    return { errors: { paymentDate: ['Date invalide'] } };
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: { id: parsed.data.enrollmentId },
    include: { payments: { select: { amountCents: true } } },
  });
  if (!enrollment) {
    return { formError: 'Inscription introuvable.' };
  }

  const paidBefore = enrollment.payments.reduce((sum, p) => sum + p.amountCents, 0);
  const financialStatus = computeFinancialStatus(enrollment.totalCents, paidBefore + amountCents);

  try {
    const payment = await prisma.payment.create({
      data: {
        enrollmentId: enrollment.id,
        amountCents,
        paymentDate,
        method: parsed.data.method,
        reference: parsed.data.reference || null,
        comment: parsed.data.comment || null,
      },
    });

    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: { financialStatus },
    });

    await logAudit({
      action: 'record_payment',
      entityType: 'Payment',
      entityId: payment.id,
      studentId: enrollment.studentId,
      newValues: {
        enrollmentId: enrollment.id,
        amountCents,
        method: payment.method,
        financialStatus,
      },
    });

    revalidatePath('/enrollments');
    revalidatePath(`/enrollments/${enrollment.id}`);
  } catch (e) {
    throw e;
  }

  return {};
}
