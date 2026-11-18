'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const StudentSchema = z.object({
  firstName: z.string().trim().min(1, 'Prénom requis'),
  lastName: z.string().trim().min(1, 'Nom requis'),
  email: z.string().email('Email invalide').trim().toLowerCase().optional().or(z.literal('')),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  postalCode: z.string().trim().optional(),
  city: z.string().trim().optional(),
  jobTitle: z.string().trim().optional(),
  internalNotes: z.string().trim().optional(),
  companyId: z.string().trim().optional().or(z.literal('')),
});

export type StudentFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function normalize(data: z.infer<typeof StudentSchema>) {
  return {
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email || null,
    phone: data.phone || null,
    address: data.address || null,
    postalCode: data.postalCode || null,
    city: data.city || null,
    jobTitle: data.jobTitle || null,
    internalNotes: data.internalNotes || null,
    companyId: data.companyId || null,
  };
}

export async function createStudent(
  _prev: StudentFormState | undefined,
  formData: FormData,
): Promise<StudentFormState> {
  await requirePermission('student.write');

  const parsed = StudentSchema.safeParse({
    firstName: formData.get('firstName'),
    lastName: formData.get('lastName'),
    email: formData.get('email'),
    phone: formData.get('phone'),
    address: formData.get('address'),
    postalCode: formData.get('postalCode'),
    city: formData.get('city'),
    jobTitle: formData.get('jobTitle'),
    internalNotes: formData.get('internalNotes'),
    companyId: formData.get('companyId'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const student = await prisma.student.create({
    data: normalize(parsed.data),
  });

  await logAudit({
    action: 'create',
    entityType: 'Student',
    entityId: student.id,
    studentId: student.id,
    newValues: {
      firstName: student.firstName,
      lastName: student.lastName,
      email: student.email,
    },
  });

  revalidatePath('/students');
  redirect(`/students/${student.id}`);
}

export async function updateStudent(
  _prev: StudentFormState | undefined,
  formData: FormData,
): Promise<StudentFormState> {
  await requirePermission('student.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = StudentSchema.safeParse({
    firstName: formData.get('firstName'),
    lastName: formData.get('lastName'),
    email: formData.get('email'),
    phone: formData.get('phone'),
    address: formData.get('address'),
    postalCode: formData.get('postalCode'),
    city: formData.get('city'),
    jobTitle: formData.get('jobTitle'),
    internalNotes: formData.get('internalNotes'),
    companyId: formData.get('companyId'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.student.findUnique({ where: { id } });
  if (!previous) return { formError: 'Étudiant introuvable.' };

  await prisma.student.update({
    where: { id },
    data: normalize(parsed.data),
  });

  await logAudit({
    action: 'update',
    entityType: 'Student',
    entityId: id,
    studentId: id,
    oldValues: { firstName: previous.firstName, lastName: previous.lastName },
    newValues: { firstName: parsed.data.firstName, lastName: parsed.data.lastName },
  });

  revalidatePath('/students');
  revalidatePath(`/students/${id}`);
  redirect(`/students/${id}`);
}

export async function archiveStudent(formData: FormData) {
  await requirePermission('student.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.student.update({
    where: { id },
    data: { isArchived: true, archivedAt: new Date() },
  });

  await logAudit({
    action: 'archive',
    entityType: 'Student',
    entityId: id,
    studentId: id,
    oldValues: { isArchived: false },
    newValues: { isArchived: true },
  });

  revalidatePath('/students');
  revalidatePath(`/students/${id}`);
  redirect('/students');
}

export async function restoreStudent(formData: FormData) {
  await requirePermission('student.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.student.update({
    where: { id },
    data: { isArchived: false, archivedAt: null },
  });

  await logAudit({
    action: 'restore',
    entityType: 'Student',
    entityId: id,
    studentId: id,
    oldValues: { isArchived: true },
    newValues: { isArchived: false },
  });

  revalidatePath('/students');
  redirect('/students');
}
