'use server';

import { revalidatePath } from 'next/cache';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';

export async function sendTestNotification() {
  const user = await requirePermission('notification.write');

  const notification = await prisma.notification.create({
    data: { userId: user.id, type: 'TEST', title: 'Notification de test' },
  });

  await logAudit({
    action: 'create',
    entityType: 'Notification',
    entityId: notification.id,
    newValues: { type: 'TEST', title: notification.title },
  });

  revalidatePath('/notifications');
}

export async function markNotificationRead(formData: FormData) {
  const user = await requirePermission('notification.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  await prisma.notification.updateMany({
    where: { id, userId: user.id },
    data: { isRead: true },
  });

  revalidatePath('/notifications');
}

export async function markAllNotificationsRead() {
  const user = await requirePermission('notification.write');

  await prisma.notification.updateMany({
    where: { userId: user.id, isRead: false },
    data: { isRead: true },
  });

  revalidatePath('/notifications');
}

export async function deleteNotification(formData: FormData) {
  const user = await requirePermission('notification.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const previous = await prisma.notification.findUnique({ where: { id } });
  if (!previous || previous.userId !== user.id) return;

  await prisma.notification.delete({ where: { id } });

  await logAudit({
    action: 'delete',
    entityType: 'Notification',
    entityId: id,
    oldValues: { type: previous.type, title: previous.title },
  });

  revalidatePath('/notifications');
}
