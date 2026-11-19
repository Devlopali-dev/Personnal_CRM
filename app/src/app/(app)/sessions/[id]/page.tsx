import { notFound } from 'next/navigation';
import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { cancelSession, uncancelSession } from '@/app/actions/sessions';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';
import { fmtDate, fmtDateTime } from '@/lib/dates';

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PREPARATION: { label: 'Préparation', tone: 'amber' },
  OPEN: { label: 'Ouverte', tone: 'green' },
  FULL: { label: 'Complète', tone: 'red' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminée', tone: 'slate' },
  CANCELLED: { label: 'Annulée', tone: 'red' },
};

const dateFmt = (d: Date) => fmtDateTime(d);

export default async function SessionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('session.read');

  const { id } = await params;

  const session = await prisma.trainingSession.findUnique({
    where: { id },
    include: { training: true, _count: { select: { enrollments: true } } },
  });

  if (!session) notFound();

  const isCancelled = session.status === 'CANCELLED';

  return (
    <>
      <PageHeader
        title={session.name ?? fmtDate(session.startDate)}
        actions={
          <>
            <Link href={`/api/exports/sessions/${session.id}/participants`}>
              <GhostButton>Exporter participants</GhostButton>
            </Link>
            {isCancelled ? (
              <form action={uncancelSession}>
                <input type="hidden" name="id" value={session.id} />
                <PrimaryButton>Réactiver</PrimaryButton>
              </form>
            ) : (
              <form action={cancelSession}>
                <input type="hidden" name="id" value={session.id} />
                <GhostButton>Annuler la session</GhostButton>
              </form>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Formation
          </h2>
          <p className="text-lg font-medium text-slate-900">{session.training.name}</p>
          <p className="text-sm text-slate-600">{session.training.reference}</p>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Statut
          </h2>
          <Badge tone={statusLabels[session.status]?.tone ?? 'slate'}>
            {statusLabels[session.status]?.label ?? session.status}
          </Badge>
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Détails
        </h2>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Début</dt>
            <dd className="font-medium text-slate-900">{dateFmt(session.startDate)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Fin</dt>
            <dd className="font-medium text-slate-900">{dateFmt(session.endDate)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Capacité</dt>
            <dd className="font-medium text-slate-900">
              {session._count.enrollments} / {session.capacity} inscrits
            </dd>
          </div>
          {session.notes && (
            <div className="col-span-2">
              <dt className="text-slate-500">Notes</dt>
              <dd className="whitespace-pre-wrap text-slate-900">{session.notes}</dd>
            </div>
          )}
        </dl>
      </Card>
    </>
  );
}
