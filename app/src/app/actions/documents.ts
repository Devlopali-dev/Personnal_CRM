'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const DocumentTypeEnum = z.enum([
  'CONVENTION',
  'CONTRACT',
  'CONVOCATION',
  'PROGRAM',
  'ATTENDANCE_SHEET',
  'CERTIFICATE',
  'COMPLETION_CERTIFICATE',
]);

const TemplateSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis'),
  type: DocumentTypeEnum,
  body: z.string().trim().min(1, 'Contenu requis'),
  variables: z.array(z.string().trim().min(1)).optional(),
});

export type TemplateFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function parseVariables(value: FormDataEntryValue | null): string[] | undefined {
  if (typeof value !== 'string') return undefined;
  const parsed = value
    .split('\n')
    .map((s) => s.trim())
    .filter(Boolean);
  return parsed.length > 0 ? parsed : undefined;
}

export async function createTemplate(
  _prev: TemplateFormState | undefined,
  formData: FormData,
): Promise<TemplateFormState> {
  await requirePermission('document.write');

  const parsed = TemplateSchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    body: formData.get('body'),
    variables: parseVariables(formData.get('variables')),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const template = await prisma.documentTemplate.create({
    data: {
      name: parsed.data.name,
      type: parsed.data.type,
      body: parsed.data.body,
      variables: parsed.data.variables ?? undefined,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'DocumentTemplate',
    entityId: template.id,
    newValues: { name: template.name, type: template.type },
  });

  revalidatePath('/documents');
  redirect(`/documents/templates/${template.id}`);
}

export async function updateTemplate(
  _prev: TemplateFormState | undefined,
  formData: FormData,
): Promise<TemplateFormState> {
  await requirePermission('document.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = TemplateSchema.safeParse({
    name: formData.get('name'),
    type: formData.get('type'),
    body: formData.get('body'),
    variables: parseVariables(formData.get('variables')),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.documentTemplate.findUnique({ where: { id } });

  await prisma.documentTemplate.update({
    where: { id },
    data: {
      name: parsed.data.name,
      type: parsed.data.type,
      body: parsed.data.body,
      variables: parsed.data.variables ?? undefined,
    },
  });

  await logAudit({
    action: 'update',
    entityType: 'DocumentTemplate',
    entityId: id,
    oldValues: previous ? { name: previous.name, type: previous.type } : undefined,
    newValues: { name: parsed.data.name, type: parsed.data.type },
  });

  revalidatePath('/documents');
  revalidatePath(`/documents/templates/${id}`);
  redirect(`/documents/templates/${id}`);
}

export async function archiveTemplate(formData: FormData) {
  await requirePermission('document.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.documentTemplate.update({ where: { id }, data: { isArchived: true } });

  await logAudit({
    action: 'archive',
    entityType: 'DocumentTemplate',
    entityId: id,
    oldValues: { isArchived: false },
    newValues: { isArchived: true },
  });

  revalidatePath('/documents');
  revalidatePath(`/documents/templates/${id}`);
  redirect('/documents/templates');
}

export async function unarchiveTemplate(formData: FormData) {
  await requirePermission('document.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.documentTemplate.update({ where: { id }, data: { isArchived: false } });

  await logAudit({
    action: 'restore',
    entityType: 'DocumentTemplate',
    entityId: id,
    oldValues: { isArchived: true },
    newValues: { isArchived: false },
  });

  revalidatePath('/documents');
  revalidatePath(`/documents/templates/${id}`);
  redirect('/documents/templates');
}

export async function generateDocument(formData: FormData) {
  await requirePermission('document.write');

  const templateId = formData.get('templateId');
  const studentId = formData.get('studentId');
  if (typeof templateId !== 'string' || !templateId) {
    redirect('/documents/templates');
  }

  const template = await prisma.documentTemplate.findUnique({ where: { id: templateId } });
  if (!template) redirect('/documents/templates');

  const student =
    typeof studentId === 'string' && studentId
      ? await prisma.student.findUnique({ where: { id: studentId } })
      : null;

  const baseName = `${template.name.replace(/[^a-zA-Z0-9]+/g, '-')}-${Date.now().toString(36)}`;
  const fileName = `${baseName}.pdf`;

  const document = await prisma.document.create({
    data: {
      documentTemplateId: template.id,
      studentId: student?.id ?? null,
      fileName,
      filePath: `/documents/${fileName}`,
      mimeType: 'application/pdf',
      fileHash: `pending-${Date.now().toString(36)}`,
      status: 'GENERATED',
    },
  });

  await logAudit({
    action: 'generate',
    entityType: 'Document',
    entityId: document.id,
    studentId: document.studentId ?? undefined,
    newValues: {
      templateId: template.id,
      templateName: template.name,
      fileName: document.fileName,
    },
  });

  revalidatePath('/documents');
  revalidatePath(`/documents/templates/${template.id}`);
  redirect(`/documents/${document.id}`);
}
