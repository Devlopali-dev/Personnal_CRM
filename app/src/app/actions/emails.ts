'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { isEmailProviderConfigured, sendEmail } from '@/lib/email';

const TemplateSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis'),
  subject: z.string().trim().min(1, 'Objet requis'),
  body: z.string().trim().min(1, 'Corps requis'),
  variables: z.string().trim().optional(),
});

export type EmailTemplateFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function parseVariables(raw: string | undefined): string[] {
  if (!raw) return [];
  return [...new Set(raw.split('\n').map((l) => l.trim()).filter(Boolean))];
}

export async function createTemplate(
  _prev: EmailTemplateFormState | undefined,
  formData: FormData,
): Promise<EmailTemplateFormState> {
  await requirePermission('email.write');

  const parsed = TemplateSchema.safeParse({
    name: formData.get('name'),
    subject: formData.get('subject'),
    body: formData.get('body'),
    variables: formData.get('variables'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const variables = parseVariables(parsed.data.variables);

  const template = await prisma.emailTemplate.create({
    data: {
      name: parsed.data.name,
      subject: parsed.data.subject,
      body: parsed.data.body,
      variables: variables.length > 0 ? variables : undefined,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'EmailTemplate',
    entityId: template.id,
    newValues: { name: template.name, subject: template.subject },
  });

  revalidatePath('/emails');
  redirect(`/emails/${template.id}`);
}

export async function updateTemplate(
  _prev: EmailTemplateFormState | undefined,
  formData: FormData,
): Promise<EmailTemplateFormState> {
  await requirePermission('email.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = TemplateSchema.safeParse({
    name: formData.get('name'),
    subject: formData.get('subject'),
    body: formData.get('body'),
    variables: formData.get('variables'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const variables = parseVariables(parsed.data.variables);
  const previous = await prisma.emailTemplate.findUnique({ where: { id } });
  if (!previous) return { formError: 'Modèle introuvable.' };

  const template = await prisma.emailTemplate.update({
    where: { id },
    data: {
      name: parsed.data.name,
      subject: parsed.data.subject,
      body: parsed.data.body,
      variables: variables.length > 0 ? variables : Prisma.JsonNull,
    },
  });

  await logAudit({
    action: 'update',
    entityType: 'EmailTemplate',
    entityId: id,
    oldValues: { name: previous.name, subject: previous.subject },
    newValues: { name: template.name, subject: template.subject },
  });

  revalidatePath('/emails');
  revalidatePath(`/emails/${id}`);
  redirect(`/emails/${id}`);
}

export async function archiveTemplate(formData: FormData) {
  await requirePermission('email.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.emailTemplate.update({
    where: { id },
    data: { isArchived: true },
  });

  await logAudit({
    action: 'archive',
    entityType: 'EmailTemplate',
    entityId: id,
    oldValues: { isArchived: false },
    newValues: { isArchived: true },
  });

  revalidatePath('/emails');
  redirect('/emails');
}

export async function restoreTemplate(formData: FormData) {
  await requirePermission('email.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.emailTemplate.update({
    where: { id },
    data: { isArchived: false },
  });

  await logAudit({
    action: 'restore',
    entityType: 'EmailTemplate',
    entityId: id,
    oldValues: { isArchived: true },
    newValues: { isArchived: false },
  });

  revalidatePath('/emails');
  redirect('/emails');
}

function interpolate(text: string, student: { firstName: string; lastName: string; email: string | null }) {
  return text
    .replace(/\{\{\s*prenom\s*\}\}/gi, student.firstName)
    .replace(/\{\{\s*nom\s*\}\}/gi, student.lastName)
    .replace(/\{\{\s*email\s*\}\}/gi, student.email ?? '');
}

export async function sendTemplateEmail(formData: FormData) {
  await requirePermission('email.write');

  const templateId = formData.get('templateId');
  const studentId = formData.get('studentId');
  if (typeof templateId !== 'string' || !templateId) return;
  if (typeof studentId !== 'string' || !studentId) return;

  const template = await prisma.emailTemplate.findUnique({ where: { id: templateId } });
  if (!template || template.isArchived) return;

  const student = await prisma.student.findUnique({ where: { id: studentId } });
  if (!student) return;

  const toEmail = student.email ?? '';
  const subject = interpolate(template.subject, student);
  const body = interpolate(template.body, student);

  const providerConfigured = await isEmailProviderConfigured();
  const result = providerConfigured ? await sendEmail({ to: toEmail, subject, text: body }) : null;

  const log = await prisma.emailLog.create({
    data: {
      emailTemplateId: template.id,
      studentId: student.id,
      toEmail,
      subject,
      body,
      status: result?.ok ? 'SENT' : result ? 'FAILED' : 'SENT',
      externalId: result?.ok ? result.externalId : undefined,
      error: result && !result.ok ? result.error : undefined,
      sentAt: new Date(),
    },
  });

  await logAudit({
    action: 'send',
    entityType: 'EmailLog',
    entityId: log.id,
    studentId: student.id,
    newValues: { templateId: template.id, toEmail: log.toEmail },
  });

  revalidatePath(`/emails/${templateId}`);
  revalidatePath('/emails');
  redirect(`/emails/${templateId}`);
}
