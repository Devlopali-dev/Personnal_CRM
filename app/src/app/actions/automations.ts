'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const IntegrationSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis'),
  provider: z.string().trim().min(1, 'Connecteur requis'),
  isEnabled: z.boolean(),
  config: z.record(z.string(), z.unknown()).optional(),
});

export type IntegrationFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

function parseConfig(formData: FormData): Record<string, unknown> | undefined {
  const raw = formData.get('config');
  if (typeof raw !== 'string' || !raw.trim()) return undefined;
  try {
    const parsed = JSON.parse(raw);
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('La configuration doit être un objet JSON');
    }
    return parsed as Record<string, unknown>;
  } catch {
    return undefined;
  }
}

export async function createIntegration(
  _prev: IntegrationFormState | undefined,
  formData: FormData,
): Promise<IntegrationFormState> {
  await requirePermission('automation.write');

  const config = parseConfig(formData);
  if (config === undefined && ((formData.get('config') as string) ?? '').trim()) {
    return { formError: 'Configuration JSON invalide (objet attendu).' };
  }

  const parsed = IntegrationSchema.safeParse({
    name: formData.get('name'),
    provider: formData.get('provider'),
    isEnabled: formData.get('isEnabled') === 'on',
    config,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const integration = await prisma.externalIntegration.create({
    data: {
      name: parsed.data.name,
      provider: parsed.data.provider,
      isEnabled: parsed.data.isEnabled,
      config: (parsed.data.config ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });

  await logAudit({
    action: 'create',
    entityType: 'ExternalIntegration',
    entityId: integration.id,
    newValues: { name: integration.name, provider: integration.provider, isEnabled: integration.isEnabled },
  });

  revalidatePath('/automations');
  redirect(`/automations/${integration.id}`);
}

export async function updateIntegration(
  _prev: IntegrationFormState | undefined,
  formData: FormData,
): Promise<IntegrationFormState> {
  await requirePermission('automation.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const config = parseConfig(formData);
  if (config === undefined && ((formData.get('config') as string) ?? '').trim()) {
    return { formError: 'Configuration JSON invalide (objet attendu).' };
  }

  const parsed = IntegrationSchema.safeParse({
    name: formData.get('name'),
    provider: formData.get('provider'),
    isEnabled: formData.get('isEnabled') === 'on',
    config,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const previous = await prisma.externalIntegration.findUnique({ where: { id } });

  await prisma.externalIntegration.update({
    where: { id },
    data: {
      name: parsed.data.name,
      provider: parsed.data.provider,
      isEnabled: parsed.data.isEnabled,
      config: (parsed.data.config ?? undefined) as Prisma.InputJsonValue | undefined,
    },
  });

  await logAudit({
    action: 'update',
    entityType: 'ExternalIntegration',
    entityId: id,
    oldValues: previous ? { name: previous.name, provider: previous.provider } : undefined,
    newValues: { name: parsed.data.name, provider: parsed.data.provider, isEnabled: parsed.data.isEnabled },
  });

  revalidatePath('/automations');
  revalidatePath(`/automations/${id}`);
  redirect(`/automations/${id}`);
}

export async function toggleIntegration(formData: FormData) {
  await requirePermission('automation.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const integration = await prisma.externalIntegration.findUnique({ where: { id } });
  if (!integration) return;

  await prisma.externalIntegration.update({
    where: { id },
    data: { isEnabled: !integration.isEnabled },
  });

  await logAudit({
    action: 'update',
    entityType: 'ExternalIntegration',
    entityId: id,
    oldValues: { name: integration.name, isEnabled: integration.isEnabled },
    newValues: { name: integration.name, isEnabled: !integration.isEnabled },
  });

  revalidatePath('/automations');
  revalidatePath(`/automations/${id}`);
}

export async function deleteIntegration(formData: FormData) {
  await requirePermission('automation.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.externalIntegration.findUnique({ where: { id } });

  await prisma.$transaction(async (tx) => {
    await tx.externalEvent.deleteMany({ where: { integrationId: id } });
    await tx.externalIntegration.delete({ where: { id } });
  });

  await logAudit({
    action: 'delete',
    entityType: 'ExternalIntegration',
    entityId: id,
    oldValues: previous ? { name: previous.name, provider: previous.provider } : undefined,
  });

  revalidatePath('/automations');
  redirect('/automations');
}
