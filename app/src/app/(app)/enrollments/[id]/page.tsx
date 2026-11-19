import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { cancelEnrollment, uncancelEnrollment } from '@/app/actions/enrollments';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

const adminLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  RECEIVED: { label: 'Reçu', tone: 'blue' },
  INCOMPLETE: { label: 'Incomplet', tone: 'red' },
  AWAITING_FUNDING: { label: 'Att. financement', tone: 'amber' },
  VALIDATED: { label: 'Validé', tone: 'green' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminé', tone: 'slate' },
  CANCELLED: { label: 'Annulé', tone: 'red' },
};

const pedLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  NOT_STARTED: { label: 'NC', tone: 'slate' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminé', tone: 'green' },
  ABANDONED: { label: 'Abandon', tone: 'red' },
};

const finLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  UNPAID: { label: 'Impayé', tone: 'red' },
  PARTIALLY_PAID: { label: 'Partiel', tone: 'amber' },
  PAID: { label: 'Payé', tone: 'green' },
};

export default async function EnrollmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('enrollment.read');

  const { id } = await params;

  const enrollment = await prisma.enrollment.findUnique({
    where: { id },
    include: { student: true, training: true, session: true },
  });

  if (!enrollment) notFound();

  const isCancelled = enrollment.adminStatus === 'CANCELLED';

  return (
    <>
      <PageHeader
        title={`Inscription — ${enrollment.student.lastName} ${enrollment.student.firstName}`}
        actions={
          <>
            {isCancelled ? (
              <form action={uncancelEnrollment}>
                <input type="hidden" name="id" value={enrollment.id} />
                <PrimaryButton>Réactiver</PrimaryButton>
              </form>
            ) : (
              <form action={cancelEnrollment}>
                <input type="hidden" name="id" value={enrollment.id} />
                <GhostButton>Annuler l&apos;inscription</GhostButton>
              </form>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Étudiant
          </h2>
          <p className="text-lg font-medium text-slate-900">
            {enrollment.student.lastName} {enrollment.student.firstName}
          </p>
          <p className="text-sm text-slate-600">{enrollment.student.email ?? '—'}</p>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Formation
          </h2>
          <p className="text-lg font-medium text-slate-900">{enrollment.training.name}</p>
          <p className="text-sm text-slate-600">
            {enrollment.session?.name ??
              fmtDate(enrollment.session?.startDate) ??
              'Aucune session'}
          </p>
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Statuts
        </h2>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <p className="text-sm text-slate-600">Administratif</p>
            <Badge tone={adminLabels[enrollment.adminStatus]?.tone ?? 'slate'}>
              {adminLabels[enrollment.adminStatus]?.label ?? enrollment.adminStatus}
            </Badge>
          </div>
          <div>
            <p className="text-sm text-slate-600">Pédagogique</p>
            <Badge tone={pedLabels[enrollment.pedagogicalStatus]?.tone ?? 'slate'}>
              {pedLabels[enrollment.pedagogicalStatus]?.label ?? enrollment.pedagogicalStatus}
            </Badge>
          </div>
          <div>
            <p className="text-sm text-slate-600">Financier</p>
            <Badge tone={finLabels[enrollment.financialStatus]?.tone ?? 'slate'}>
              {finLabels[enrollment.financialStatus]?.label ?? enrollment.financialStatus}
            </Badge>
          </div>
        </div>
      </Card>
    </>
  );
}
