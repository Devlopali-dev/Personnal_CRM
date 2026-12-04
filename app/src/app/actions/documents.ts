'use server';

import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { config } from '@/lib/config';
import { isDocumensoConfigured, renderPdf, sendForSignature } from '@/lib/documenso-core';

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

export type SignatureFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function requestSignature(
  _prev: SignatureFormState | undefined,
  formData: FormData,
): Promise<SignatureFormState> {
  await requirePermission('document.write');

  const documentId = formData.get('documentId');
  const signerEmail = formData.get('signerEmail');
  if (typeof documentId !== 'string' || !documentId) {
    return { formError: 'Identifiant du document manquant.' };
  }

  const document = await prisma.document.findUnique({
    where: { id: documentId },
    include: { template: true, student: true },
  });
  if (!document) return { formError: 'Document introuvable.' };
  if (!document.template) return { formError: 'Le document n’a pas de modèle associé.' };

  const email =
    typeof signerEmail === 'string' && signerEmail.trim()
      ? signerEmail.trim()
      : document.student?.email ?? '';
  if (!email) {
    return { formError: 'Adresse email du signataire manquante.' };
  }

  const pdf = await renderPdf(document.template.body, {
    nom: document.student?.lastName ?? '',
    prenom: document.student?.firstName ?? '',
    email,
  });

  const signature = await prisma.signature.create({
    data: {
      documentId: document.id,
      signerEmail: email,
      signerName: document.student ? `${document.student.lastName} ${document.student.firstName}` : undefined,
      status: 'PENDING',
    },
  });

  const result = await sendForSignature({
    pdf,
    filename: document.fileName,
    title: document.template.name,
    externalId: signature.id,
    signer: { email, name: signature.signerName ?? undefined },
  });

  if (!result.ok && (await isDocumensoConfigured())) {
    await prisma.signature.update({
      where: { id: signature.id },
      data: { status: 'PENDING', externalId: null, signedAt: null },
    });
    return { formError: `Échec de l’envoi pour signature : ${result.error}` };
  }

  await prisma.$transaction([
    prisma.signature.update({
      where: { id: signature.id },
      data: {
        status: 'SENT',
        externalId: signature.id,
        signedAt: new Date(),
      },
    }),
    prisma.document.update({
      where: { id: document.id },
      data: { status: 'PENDING_SIGNATURE' },
    }),
  ]);

  await logAudit({
    action: 'send',
    entityType: 'Document',
    entityId: document.id,
    studentId: document.studentId ?? undefined,
    newValues: { status: 'PENDING_SIGNATURE', signerEmail: email },
  });

  revalidatePath(`/documents/${document.id}`);
  redirect(`/documents/${document.id}`);
}

const MAX_INVOICE_SIZE_BYTES = 25 * 1024 * 1024;

export type ImportInvoiceFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function importInvoiceDocument(
  _prev: ImportInvoiceFormState | undefined,
  formData: FormData,
): Promise<ImportInvoiceFormState> {
  await requirePermission('document.write');

  const orderId = formData.get('orderId');
  if (typeof orderId !== 'string' || !orderId) {
    return { formError: 'Commande manquante.' };
  }

  const order = await prisma.order.findUnique({ where: { id: orderId } });
  if (!order) {
    return { formError: 'Commande introuvable.' };
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return { errors: { file: ['Fichier requis'] } };
  }
  if (file.size === 0) {
    return { errors: { file: ['Fichier vide'] } };
  }
  if (file.size > MAX_INVOICE_SIZE_BYTES) {
    return { errors: { file: ['Fichier trop volumineux (25 Mo max)'] } };
  }

  const mimeType = file.type || 'application/pdf';
  const isPdf = mimeType === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  if (!isPdf) {
    return { errors: { file: ['Seuls les fichiers PDF sont acceptés'] } };
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const fileHash = createHash('sha256').update(bytes).digest('hex');
  const extension = file.name.includes('.') ? file.name.split('.').pop() : 'pdf';
  const storedName = `invoice-${order.externalId}-${Date.now().toString(36)}.${extension}`;
  const directory = config.storageDir;
  await mkdir(directory, { recursive: true });
  const filePath = join(directory, storedName);
  await writeFile(filePath, bytes);

  const document = await prisma.document.create({
    data: {
      orderId: order.id,
      studentId: order.studentId ?? null,
      fileName: file.name,
      filePath,
      mimeType,
      fileHash,
      status: 'GENERATED',
    },
  });

  await logAudit({
    action: 'import',
    entityType: 'Document',
    entityId: document.id,
    studentId: order.studentId ?? undefined,
    newValues: { orderId: order.id, fileName: document.fileName },
  });

  revalidatePath(`/billing/orders/${order.id}`);
  revalidatePath('/documents');
  redirect(`/billing/orders/${order.id}`);
}
