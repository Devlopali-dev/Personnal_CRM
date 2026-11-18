'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const FundingOrganizationSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis'),
  type: z.enum(['CPF', 'OPCO', 'COMPANY', 'PRIVATE']),
  reference: z.string().trim().optional().or(z.literal('')),
});

export type FunderFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function normalize(data: z.infer<typeof FundingOrganizationSchema>) {
  return {
    name: data.name,
    type: data.type,
    reference: data.reference || null,
  };
}

export async function createFunder(
  _prev: FunderFormState | undefined,
  formData: FormData,
): Promise<FunderFormState> {
  await requirePermission('billing.write');

  const parsed = FundingOrganizationSchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    reference: formData.get('reference'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const funder = await prisma.fundingOrganization.create({ data: normalize(parsed.data) });

  await logAudit({
    action: 'create',
    entityType: 'FundingOrganization',
    entityId: funder.id,
    newValues: { name: funder.name, type: funder.type, reference: funder.reference },
  });

  revalidatePath('/funders');
  redirect(`/funders/${funder.id}`);
}

export async function updateFunder(
  _prev: FunderFormState | undefined,
  formData: FormData,
): Promise<FunderFormState> {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = FundingOrganizationSchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    reference: formData.get('reference'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.fundingOrganization.findUnique({ where: { id } });
  if (!previous) return { formError: 'Organisme financeur introuvable.' };

  const funder = await prisma.fundingOrganization.update({
    where: { id },
    data: normalize(parsed.data),
  });

  await logAudit({
    action: 'update',
    entityType: 'FundingOrganization',
    entityId: id,
    oldValues: { name: previous.name, type: previous.type, reference: previous.reference },
    newValues: { name: funder.name, type: funder.type, reference: funder.reference },
  });

  revalidatePath('/funders');
  revalidatePath(`/funders/${id}`);
  redirect(`/funders/${id}`);
}

export async function archiveFunder(formData: FormData) {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.fundingOrganization.update({ where: { id }, data: { isArchived: true } });

  await logAudit({
    action: 'archive',
    entityType: 'FundingOrganization',
    entityId: id,
    oldValues: { isArchived: false },
    newValues: { isArchived: true },
  });

  revalidatePath('/funders');
  redirect('/funders');
}

export async function restoreFunder(formData: FormData) {
  await requirePermission('billing.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.fundingOrganization.update({ where: { id }, data: { isArchived: false } });

  await logAudit({
    action: 'restore',
    entityType: 'FundingOrganization',
    entityId: id,
    oldValues: { isArchived: true },
    newValues: { isArchived: false },
  });

  revalidatePath('/funders');
  redirect('/funders');
}
