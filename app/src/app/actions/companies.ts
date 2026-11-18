'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const CompanySchema = z.object({
  name: z.string().trim().min(1, 'Nom requis'),
  siret: z.string().trim().optional().or(z.literal('')),
  address: z.string().trim().optional().or(z.literal('')),
  postalCode: z.string().trim().optional().or(z.literal('')),
  city: z.string().trim().optional().or(z.literal('')),
  contactEmail: z
    .string()
    .trim()
    .email('Email invalide')
    .optional()
    .or(z.literal('')),
  contactPhone: z.string().trim().optional().or(z.literal('')),
});

export type CompanyFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function normalize(data: z.infer<typeof CompanySchema>) {
  return {
    name: data.name,
    siret: data.siret || null,
    address: data.address || null,
    postalCode: data.postalCode || null,
    city: data.city || null,
    contactEmail: data.contactEmail || null,
    contactPhone: data.contactPhone || null,
  };
}

export async function createCompany(
  _prev: CompanyFormState | undefined,
  formData: FormData,
): Promise<CompanyFormState> {
  await requirePermission('company.write');

  const parsed = CompanySchema.safeParse({
    name: formData.get('name'),
    siret: formData.get('siret'),
    address: formData.get('address'),
    postalCode: formData.get('postalCode'),
    city: formData.get('city'),
    contactEmail: formData.get('contactEmail'),
    contactPhone: formData.get('contactPhone'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  let company;
  try {
    company = await prisma.company.create({ data: normalize(parsed.data) });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { formError: 'Ce numéro SIRET est déjà utilisé par une autre entreprise.' };
    }
    throw err;
  }

  await logAudit({
    action: 'create',
    entityType: 'Company',
    entityId: company.id,
    newValues: { name: company.name, siret: company.siret },
  });

  revalidatePath('/companies');
  redirect(`/companies/${company.id}`);
}

export async function updateCompany(
  _prev: CompanyFormState | undefined,
  formData: FormData,
): Promise<CompanyFormState> {
  await requirePermission('company.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = CompanySchema.safeParse({
    name: formData.get('name'),
    siret: formData.get('siret'),
    address: formData.get('address'),
    postalCode: formData.get('postalCode'),
    city: formData.get('city'),
    contactEmail: formData.get('contactEmail'),
    contactPhone: formData.get('contactPhone'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.company.findUnique({ where: { id } });
  if (!previous) return { formError: 'Entreprise introuvable.' };

  let company;
  try {
    company = await prisma.company.update({
      where: { id },
      data: normalize(parsed.data),
    });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { formError: 'Ce numéro SIRET est déjà utilisé par une autre entreprise.' };
    }
    throw err;
  }

  await logAudit({
    action: 'update',
    entityType: 'Company',
    entityId: id,
    oldValues: { name: previous.name, siret: previous.siret },
    newValues: { name: company.name, siret: company.siret },
  });

  revalidatePath('/companies');
  revalidatePath(`/companies/${id}`);
  redirect(`/companies/${id}`);
}

export async function archiveCompany(formData: FormData) {
  await requirePermission('company.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.company.update({ where: { id }, data: { isArchived: true } });

  await logAudit({
    action: 'archive',
    entityType: 'Company',
    entityId: id,
    oldValues: { isArchived: false },
    newValues: { isArchived: true },
  });

  revalidatePath('/companies');
  redirect('/companies');
}

export async function restoreCompany(formData: FormData) {
  await requirePermission('company.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.company.update({ where: { id }, data: { isArchived: false } });

  await logAudit({
    action: 'restore',
    entityType: 'Company',
    entityId: id,
    oldValues: { isArchived: true },
    newValues: { isArchived: false },
  });

  revalidatePath('/companies');
  redirect('/companies');
}
