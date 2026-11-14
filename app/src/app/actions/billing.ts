'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const InvoiceSchema = z.object({
  number: z.string().trim().optional(),
  enrollmentId: z.string().trim().optional(),
  studentId: z.string().trim().optional(),
  issueDate: z.coerce.date(),
  dueDate: z.coerce.date(),
  status: z.enum(['UNPAID', 'PARTIALLY_PAID', 'PAID', 'LATE', 'REFUNDED', 'CANCELLED']),
  lines: z
    .array(
      z.object({
        description: z.string().trim().min(1, 'Description requise'),
        quantity: z.coerce.number().int().min(1, 'Quantité minimale : 1'),
        unitPriceCents: z.coerce.number().int().nonnegative(),
      }),
    )
    .min(1, 'Au moins une ligne requise'),
});

export type InvoiceFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

const eurToCents = (v: string | null): number | null => {
  if (v == null || v.trim() === '') return null;
  const n = Number(v.replace(',', '.'));
  return Number.isNaN(n) ? null : Math.round(n * 100);
};

type LineInput = { description: string; quantity: number; unitPriceCents: number };

function parseLines(formData: FormData): LineInput[] {
  const descs = formData.getAll('lineDescription') as string[];
  const qties = formData.getAll('lineQuantity') as string[];
  const prices = formData.getAll('lineUnitPrice') as string[];
  const lines: LineInput[] = [];
  for (let i = 0; i < descs.length; i++) {
    const description = (descs[i] ?? '').trim();
    if (!description) continue;
    lines.push({
      description,
      quantity: Number(qties[i] ?? '1') || 1,
      unitPriceCents: eurToCents(prices[i] ?? null) ?? 0,
    });
  }
  return lines;
}

const lineTotal = (l: LineInput) => l.quantity * l.unitPriceCents;

export async function createInvoice(
  _prev: InvoiceFormState | undefined,
  formData: FormData,
): Promise<InvoiceFormState> {
  await requirePermission('billing.write');

  const parsed = InvoiceSchema.safeParse({
    number: (formData.get('number') as string) || undefined,
    enrollmentId: (formData.get('enrollmentId') as string) || undefined,
    studentId: (formData.get('studentId') as string) || undefined,
    issueDate: formData.get('issueDate'),
    dueDate: formData.get('dueDate'),
    status: formData.get('status'),
    lines: parseLines(formData),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const lines = parsed.data.lines;
  const totalCents = lines.reduce((s, l) => s + lineTotal(l), 0);
  const number =
    parsed.data.number ||
    `INV-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}`;

  const invoice = await prisma.invoice.create({
    data: {
      number,
      enrollmentId: parsed.data.enrollmentId ?? null,
      studentId: parsed.data.studentId ?? null,
      issueDate: parsed.data.issueDate,
      dueDate: parsed.data.dueDate,
      status: parsed.data.status,
      totalCents,
      lines: {
        create: lines.map((l) => ({
          description: l.description,
          quantity: l.quantity,
          unitPriceCents: l.unitPriceCents,
          totalCents: lineTotal(l),
        })),
      },
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'Invoice',
    entityId: invoice.id,
    studentId: invoice.studentId ?? undefined,
    newValues: { number: invoice.number, status: invoice.status, totalCents: invoice.totalCents },
  });

  revalidatePath('/billing');
  redirect(`/billing/${invoice.id}`);
}

export async function updateInvoice(
  _prev: InvoiceFormState | undefined,
  formData: FormData,
): Promise<InvoiceFormState> {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = InvoiceSchema.safeParse({
    number: (formData.get('number') as string) || undefined,
    enrollmentId: (formData.get('enrollmentId') as string) || undefined,
    studentId: (formData.get('studentId') as string) || undefined,
    issueDate: formData.get('issueDate'),
    dueDate: formData.get('dueDate'),
    status: formData.get('status'),
    lines: parseLines(formData),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const lines = parsed.data.lines;
  const totalCents = lines.reduce((s, l) => s + lineTotal(l), 0);
  const number =
    parsed.data.number ||
    `INV-${new Date().getFullYear()}-${Date.now().toString(36).toUpperCase()}`;

  const previous = await prisma.invoice.findUnique({ where: { id } });

  await prisma.$transaction(async (tx) => {
    await tx.invoiceLine.deleteMany({ where: { invoiceId: id } });
    await tx.invoice.update({
      where: { id },
      data: {
        number,
        enrollmentId: parsed.data.enrollmentId ?? null,
        studentId: parsed.data.studentId ?? null,
        issueDate: parsed.data.issueDate,
        dueDate: parsed.data.dueDate,
        status: parsed.data.status,
        totalCents,
        lines: {
          create: lines.map((l) => ({
            description: l.description,
            quantity: l.quantity,
            unitPriceCents: l.unitPriceCents,
            totalCents: lineTotal(l),
          })),
        },
      },
    });
  });

  await logAudit({
    action: 'update',
    entityType: 'Invoice',
    entityId: id,
    studentId: parsed.data.studentId ?? undefined,
    oldValues: previous ? { number: previous.number, status: previous.status } : undefined,
    newValues: { number, status: parsed.data.status, totalCents },
  });

  revalidatePath('/billing');
  revalidatePath(`/billing/${id}`);
  redirect(`/billing/${id}`);
}

export async function cancelInvoice(formData: FormData) {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.invoice.findUnique({ where: { id } });

  await prisma.invoice.update({ where: { id }, data: { status: 'CANCELLED' } });

  await logAudit({
    action: 'cancel',
    entityType: 'Invoice',
    entityId: id,
    studentId: previous?.studentId ?? undefined,
    oldValues: { status: previous?.status },
    newValues: { status: 'CANCELLED' },
  });

  revalidatePath('/billing');
  revalidatePath(`/billing/${id}`);
  redirect('/billing');
}

export async function uncancelInvoice(formData: FormData) {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.invoice.findUnique({ where: { id } });

  await prisma.invoice.update({ where: { id }, data: { status: 'UNPAID' } });

  await logAudit({
    action: 'uncancel',
    entityType: 'Invoice',
    entityId: id,
    studentId: previous?.studentId ?? undefined,
    oldValues: { status: previous?.status },
    newValues: { status: 'UNPAID' },
  });

  revalidatePath('/billing');
  revalidatePath(`/billing/${id}`);
  redirect('/billing');
}

const PaymentSchema = z.object({
  invoiceId: z.string().min(1),
  amountCents: z.coerce.number().int().positive(),
  paymentDate: z.coerce.date(),
  method: z.enum(['BANK_TRANSFER', 'CARD', 'THRIVECART', 'CPF', 'CHECK', 'OTHER']),
  reference: z.string().trim().optional(),
  comment: z.string().trim().optional(),
});

export async function recordPayment(
  _prev: { formError?: string } | undefined,
  formData: FormData,
): Promise<{ formError?: string }> {
  await requirePermission('billing.write');

  const parsed = PaymentSchema.safeParse({
    invoiceId: formData.get('invoiceId'),
    amountCents: eurToCents(formData.get('amount') as string),
    paymentDate: formData.get('paymentDate'),
    method: formData.get('method'),
    reference: (formData.get('reference') as string) || undefined,
    comment: (formData.get('comment') as string) || undefined,
  });

  if (!parsed.success) {
    return { formError: 'Montant invalide.' };
  }

  const { invoiceId, amountCents, paymentDate, method, reference, comment } = parsed.data;

  let paymentId: string | null = null;
  let invoiceStudentId: string | null | undefined;

  await prisma.$transaction(async (tx) => {
    const invoice = await tx.invoice.findUnique({
      where: { id: invoiceId },
      include: { payments: { select: { amountCents: true } } },
    });
    if (!invoice) return;
    invoiceStudentId = invoice.studentId;

    const payment = await tx.payment.create({
      data: { invoiceId, amountCents, paymentDate, method, reference, comment },
    });
    paymentId = payment.id;

    const paid = invoice.payments.reduce((s, p) => s + p.amountCents, 0) + amountCents;
    const status = paid >= invoice.totalCents ? 'PAID' : paid > 0 ? 'PARTIALLY_PAID' : 'UNPAID';
    await tx.invoice.update({ where: { id: invoiceId }, data: { status } });
  });

  if (paymentId) {
    await logAudit({
      action: 'create',
      entityType: 'Payment',
      entityId: paymentId,
      studentId: invoiceStudentId ?? undefined,
      newValues: { invoiceId, amountCents, method },
    });
  }

  revalidatePath('/billing');
  revalidatePath(`/billing/${invoiceId}`);
  return {};
}
