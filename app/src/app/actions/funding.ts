'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const FundingApplicationSchema = z.object({
  enrollmentId: z.string().trim().min(1, 'Inscription requise'),
  organizationId: z.string().trim().optional(),
  newOrganizationName: z.string().trim().optional(),
  type: z.enum(['CPF', 'OPCO', 'COMPANY', 'PRIVATE']),
  dossierReference: z.string().trim().optional(),
  amountRequestedCents: z.coerce.number().int().nonnegative().nullish(),
  amountAcceptedCents: z.coerce.number().int().nonnegative().nullish(),
  requestDate: z.coerce.date().nullish(),
  acceptanceDate: z.coerce.date().nullish(),
  invoiceDate: z.coerce.date().nullish(),
  invoiceNumber: z.string().trim().optional(),
  amountReceivedCents: z.coerce.number().int().nonnegative().nullish(),
  receivedDate: z.coerce.date().nullish(),
  status: z.enum(['TO_CREATE', 'IN_PREPARATION', 'SENT', 'PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED']),
  comments: z.string().trim().optional(),
});

export type FundingFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

type FundingInput = z.infer<typeof FundingApplicationSchema>;

// Convertit un champ "montant en euros" optionnel (string) en centimes, ou null.
function eurToCents(v: string | null): number | null {
  if (v == null || v.trim() === '') return null;
  const n = Number(v.replace(',', '.'));
  if (Number.isNaN(n)) return null;
  return Math.round(n * 100);
}

function toDate(v: string | null): Date | null {
  if (v == null || v.trim() === '') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
}

function buildData(formData: FormData): FundingInput {
  return {
    enrollmentId: (formData.get('enrollmentId') as string) ?? '',
    organizationId: (formData.get('organizationId') as string) || undefined,
    newOrganizationName: (formData.get('newOrganizationName') as string) || undefined,
    type: (formData.get('type') as FundingInput['type']) ?? 'OPCO',
    dossierReference: (formData.get('dossierReference') as string) || undefined,
    amountRequestedCents: eurToCents(formData.get('amountRequested') as string),
    amountAcceptedCents: eurToCents(formData.get('amountAccepted') as string),
    requestDate: toDate(formData.get('requestDate') as string),
    acceptanceDate: toDate(formData.get('acceptanceDate') as string),
    invoiceDate: toDate(formData.get('invoiceDate') as string),
    invoiceNumber: (formData.get('invoiceNumber') as string) || undefined,
    amountReceivedCents: eurToCents(formData.get('amountReceived') as string),
    receivedDate: toDate(formData.get('receivedDate') as string),
    status: (formData.get('status') as FundingInput['status']) ?? 'TO_CREATE',
    comments: (formData.get('comments') as string) || undefined,
  };
}

async function resolveOrganization(input: FundingInput): Promise<string | null> {
  if (input.organizationId) return input.organizationId;
  if (input.newOrganizationName) {
    const org = await prisma.fundingOrganization.create({
      data: { name: input.newOrganizationName, type: input.type },
    });
    return org.id;
  }
  return null;
}

export async function createFundingApplication(
  _prev: FundingFormState | undefined,
  formData: FormData,
): Promise<FundingFormState> {
  await requirePermission('billing.write');

  const parsed = FundingApplicationSchema.safeParse(buildData(formData));
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const organizationId = await resolveOrganization(parsed.data);

  const app = await prisma.fundingApplication.create({
    data: {
      enrollmentId: parsed.data.enrollmentId,
      fundingOrganizationId: organizationId,
      type: parsed.data.type,
      dossierReference: parsed.data.dossierReference,
      amountRequestedCents: parsed.data.amountRequestedCents ?? null,
      amountAcceptedCents: parsed.data.amountAcceptedCents ?? null,
      requestDate: parsed.data.requestDate ?? null,
      acceptanceDate: parsed.data.acceptanceDate ?? null,
      invoiceDate: parsed.data.invoiceDate ?? null,
      invoiceNumber: parsed.data.invoiceNumber,
      amountReceivedCents: parsed.data.amountReceivedCents ?? null,
      receivedDate: parsed.data.receivedDate ?? null,
      status: parsed.data.status,
      comments: parsed.data.comments,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'FundingApplication',
    entityId: app.id,
    newValues: {
      enrollmentId: app.enrollmentId,
      type: app.type,
      status: app.status,
    },
  });

  revalidatePath('/funding');
  redirect(`/funding/${app.id}`);
}

export async function updateFundingApplication(
  _prev: FundingFormState | undefined,
  formData: FormData,
): Promise<FundingFormState> {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = FundingApplicationSchema.safeParse(buildData(formData));
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const organizationId = await resolveOrganization(parsed.data);

  const previous = await prisma.fundingApplication.findUnique({ where: { id } });

  await prisma.fundingApplication.update({
    where: { id },
    data: {
      enrollmentId: parsed.data.enrollmentId,
      fundingOrganizationId: organizationId,
      type: parsed.data.type,
      dossierReference: parsed.data.dossierReference,
      amountRequestedCents: parsed.data.amountRequestedCents ?? null,
      amountAcceptedCents: parsed.data.amountAcceptedCents ?? null,
      requestDate: parsed.data.requestDate ?? null,
      acceptanceDate: parsed.data.acceptanceDate ?? null,
      invoiceDate: parsed.data.invoiceDate ?? null,
      invoiceNumber: parsed.data.invoiceNumber,
      amountReceivedCents: parsed.data.amountReceivedCents ?? null,
      receivedDate: parsed.data.receivedDate ?? null,
      status: parsed.data.status,
      comments: parsed.data.comments,
    },
  });

  await logAudit({
    action: 'update',
    entityType: 'FundingApplication',
    entityId: id,
    oldValues: previous ? { type: previous.type, status: previous.status } : undefined,
    newValues: { type: parsed.data.type, status: parsed.data.status },
  });

  revalidatePath('/funding');
  revalidatePath(`/funding/${id}`);
  redirect(`/funding/${id}`);
}

export async function cancelFundingApplication(formData: FormData) {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.fundingApplication.update({
    where: { id },
    data: { status: 'CANCELLED' },
  });

  await logAudit({
    action: 'cancel',
    entityType: 'FundingApplication',
    entityId: id,
    oldValues: { status: 'ACTIVE' },
    newValues: { status: 'CANCELLED' },
  });

  revalidatePath('/funding');
  revalidatePath(`/funding/${id}`);
  redirect('/funding');
}

export async function uncancelFundingApplication(formData: FormData) {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.fundingApplication.update({
    where: { id },
    data: { status: 'IN_PREPARATION' },
  });

  await logAudit({
    action: 'uncancel',
    entityType: 'FundingApplication',
    entityId: id,
    oldValues: { status: 'CANCELLED' },
    newValues: { status: 'IN_PREPARATION' },
  });

  revalidatePath('/funding');
  revalidatePath(`/funding/${id}`);
  redirect('/funding');
}
