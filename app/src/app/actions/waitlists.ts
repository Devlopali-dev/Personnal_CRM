'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

const WAITLIST_STATUSES = [
  'WAITING',
  'OFFERED',
  'ACCEPTED',
  'DECLINED',
  'CANCELLED',
] as const;

export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

const WaitlistSchema = z.object({
  sessionId: z.string().trim().min(1, 'Session requise'),
  studentId: z.string().trim().min(1, 'Étudiant requis'),
  position: z.coerce.number().int().min(1, 'Position invalide').optional(),
  status: z.enum(WAITLIST_STATUSES).optional(),
});

export type WaitlistFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function addWaitlistEntry(
  _prev: WaitlistFormState | undefined,
  formData: FormData,
): Promise<WaitlistFormState> {
  await requirePermission('session.write');

  const positionRaw = formData.get('position');
  const parsed = WaitlistSchema.safeParse({
    sessionId: formData.get('sessionId'),
    studentId: formData.get('studentId'),
    position:
      positionRaw == null || (typeof positionRaw === 'string' && positionRaw.trim() === '')
        ? undefined
        : positionRaw,
    status: formData.get('status') || 'WAITING',
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  let position = parsed.data.position;
  if (position == null) {
    const max = await prisma.waitlistEntry.aggregate({
      where: { sessionId: parsed.data.sessionId },
      _max: { position: true },
    });
    position = (max._max.position ?? 0) + 1;
  }

  let entry;
  try {
    entry = await prisma.waitlistEntry.create({
      data: {
        sessionId: parsed.data.sessionId,
        studentId: parsed.data.studentId,
        position,
        status: parsed.data.status ?? 'WAITING',
      },
    });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { formError: 'Cet étudiant est déjà sur la liste d’attente de cette session.' };
    }
    throw err;
  }

  await logAudit({
    action: 'create',
    entityType: 'WaitlistEntry',
    entityId: entry.id,
    studentId: entry.studentId,
    newValues: { sessionId: entry.sessionId, position: entry.position, status: entry.status },
  });

  revalidatePath('/waitlists');
  redirect(`/waitlists/${entry.id}`);
}

export async function updateWaitlistEntry(
  _prev: WaitlistFormState | undefined,
  formData: FormData,
): Promise<WaitlistFormState> {
  await requirePermission('session.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const positionRaw = formData.get('position');
  const parsed = WaitlistSchema.safeParse({
    sessionId: formData.get('sessionId'),
    studentId: formData.get('studentId'),
    position:
      positionRaw == null || (typeof positionRaw === 'string' && positionRaw.trim() === '')
        ? undefined
        : positionRaw,
    status: formData.get('status') || 'WAITING',
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  if (parsed.data.position == null) {
    return { formError: 'La position est requise.' };
  }

  const previous = await prisma.waitlistEntry.findUnique({ where: { id } });
  if (!previous) return { formError: 'Entrée de liste d’attente introuvable.' };

  let entry;
  try {
    entry = await prisma.waitlistEntry.update({
      where: { id },
      data: {
        sessionId: parsed.data.sessionId,
        studentId: parsed.data.studentId,
        position: parsed.data.position,
        status: parsed.data.status ?? previous.status,
      },
    });
  } catch (err) {
    if (err instanceof Error && 'code' in err && (err as { code?: string }).code === 'P2002') {
      return { formError: 'Cet étudiant est déjà sur la liste d’attente de cette session.' };
    }
    throw err;
  }

  await logAudit({
    action: 'update',
    entityType: 'WaitlistEntry',
    entityId: id,
    studentId: entry.studentId,
    oldValues: { position: previous.position, status: previous.status },
    newValues: { position: entry.position, status: entry.status },
  });

  revalidatePath('/waitlists');
  revalidatePath(`/waitlists/${id}`);
  redirect(`/waitlists/${id}`);
}

export async function setWaitlistStatus(formData: FormData) {
  await requirePermission('session.write');

  const id = formData.get('id');
  const status = formData.get('status');
  if (typeof id !== 'string' || !id) return;
  if (typeof status !== 'string' || !(WAITLIST_STATUSES as readonly string[]).includes(status)) return;

  const previous = await prisma.waitlistEntry.findUnique({ where: { id } });
  if (!previous) return;

  await prisma.waitlistEntry.update({ where: { id }, data: { status: status as WaitlistStatus } });

  await logAudit({
    action: 'update',
    entityType: 'WaitlistEntry',
    entityId: id,
    studentId: previous.studentId,
    oldValues: { status: previous.status },
    newValues: { status },
  });

  revalidatePath('/waitlists');
  revalidatePath(`/waitlists/${id}`);
}

export async function removeWaitlistEntry(formData: FormData) {
  await requirePermission('session.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.waitlistEntry.findUnique({ where: { id } });
  if (!previous) return;

  await prisma.waitlistEntry.delete({ where: { id } });

  await logAudit({
    action: 'delete',
    entityType: 'WaitlistEntry',
    entityId: id,
    studentId: previous.studentId,
    oldValues: { sessionId: previous.sessionId, position: previous.position, status: previous.status },
  });

  revalidatePath('/waitlists');
  redirect('/waitlists');
}
