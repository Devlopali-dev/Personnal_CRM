import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import {
  deleteNotification,
  markAllNotificationsRead,
  markNotificationRead,
  sendTestNotification,
} from '@/app/actions/notifications';
import { PendingSubmit } from '@/components/pending-submit';
import { Badge, Card, PageHeader } from '@/components/ui';

const typeLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  TEST: { label: 'Test', tone: 'blue' },
  SURVEY: { label: 'Questionnaire', tone: 'green' },
  ENROLLMENT: { label: 'Inscription', tone: 'blue' },
  BILLING: { label: 'Facturation', tone: 'amber' },
  DOCUMENT: { label: 'Document', tone: 'slate' },
  MESSAGE: { label: 'Message', tone: 'slate' },
};

const fmtDateTime = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function NotificationsPage() {
  const user = await requirePermission('notification.read');

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: [{ isRead: 'asc' }, { createdAt: 'desc' }],
    take: 100,
  });

  const unread = notifications.filter((n) => !n.isRead).length;

  return (
    <>
      <PageHeader
        title="Notifications"
        subtitle={
          unread > 0
            ? `${unread} non lue${unread > 1 ? 's' : ''}`
            : 'Aucune notification non lue'
        }
        actions={
          <>
            {unread > 0 && (
              <form action={markAllNotificationsRead}>
                <PendingSubmit pendingText="Marquage…">Tout marquer comme lu</PendingSubmit>
              </form>
            )}
            <form action={sendTestNotification}>
              <PendingSubmit pendingText="Envoi…" tone="primary">
                Envoyer une notification de test
              </PendingSubmit>
            </form>
          </>
        }
      />

      <div className="space-y-3">
        {notifications.map((n) => (
          <Card key={n.id} className="p-4" data-id={n.id}>
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3">
                <span
                  aria-hidden
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    n.isRead ? 'bg-slate-300' : 'bg-blue-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className={`truncate text-sm ${n.isRead ? 'text-slate-500' : 'font-semibold text-slate-900'}`}>
                      {n.title}
                    </p>
                    <Badge tone={typeLabels[n.type]?.tone ?? 'slate'}>
                      {typeLabels[n.type]?.label ?? n.type}
                    </Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-500">{fmtDateTime(n.createdAt)}</p>
                  {n.link && (
                    <Link href={n.link} className="mt-1 inline-block text-sm text-blue-600 hover:underline">
                      Voir
                    </Link>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-2">
                {!n.isRead && (
                  <form action={markNotificationRead}>
                    <input type="hidden" name="id" value={n.id} />
                    <PendingSubmit pendingText="Marquage…">Marquer comme lu</PendingSubmit>
                  </form>
                )}
                <form action={deleteNotification}>
                  <input type="hidden" name="id" value={n.id} />
                  <PendingSubmit pendingText="Suppression…">Supprimer</PendingSubmit>
                </form>
              </div>
            </div>
          </Card>
        ))}
        {notifications.length === 0 && (
          <Card className="p-6 text-sm text-slate-500">Aucune notification.</Card>
        )}
      </div>
    </>
  );
}
