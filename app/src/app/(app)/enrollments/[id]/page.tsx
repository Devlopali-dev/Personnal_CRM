import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { cancelEnrollment, uncancelEnrollment } from '@/app/actions/enrollments';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';
import { EnrollmentPaymentForm } from '@/components/enrollment-payment-form';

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

const methodLabels: Record<string, string> = {
  BANK_TRANSFER: 'Virement',
  CARD: 'Carte',
  THRIVECART: 'ThriveCart',
  CPF: 'CPF',
  CHECK: 'Chèque',
  OTHER: 'Autre',
};

const eur = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export default async function EnrollmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('enrollment.read');

  const { id } = await params;

  const enrollment = await prisma.enrollment.findUnique({
    where: { id },
    include: {
      student: true,
      training: true,
      session: true,
      payments: { orderBy: { paymentDate: 'asc' } },
    },
  });

  if (!enrollment) notFound();

  const isCancelled = enrollment.adminStatus === 'CANCELLED';
  const paid = enrollment.payments.reduce((s, p) => s + p.amountCents, 0);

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

      <Card className="mt-4 p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Paiements
          </h2>
          <div className="text-sm text-slate-700">
            {enrollment.totalCents != null && (
              <span className="mr-3">
                Attendu : <span className="font-semibold text-slate-900">{eur(enrollment.totalCents)}</span>
              </span>
            )}
            Payé : <span className="font-semibold text-slate-900">{eur(paid)}</span>
            {enrollment.totalCents != null && (
              <span className="ml-3">
                Reste :{' '}
                <span className="font-semibold text-slate-900">
                  {eur(Math.max(enrollment.totalCents - paid, 0))}
                </span>
              </span>
            )}
          </div>
        </div>

        <TableShell>
          <TableHead cols={['Date', 'Montant', 'Mode', 'Référence', 'Commentaire']} />
          <tbody className="divide-y divide-slate-200 text-slate-700">
            {enrollment.payments.map((p) => (
              <tr key={p.id}>
                <td className="p-3">{fmtDate(p.paymentDate)}</td>
                <td className="p-3 font-medium text-slate-900">{eur(p.amountCents)}</td>
                <td className="p-3">{methodLabels[p.method] ?? p.method}</td>
                <td className="p-3">{p.reference ?? '—'}</td>
                <td className="p-3">{p.comment ?? '—'}</td>
              </tr>
            ))}
            {enrollment.payments.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-slate-500">
                  Aucun paiement enregistré.
                </td>
              </tr>
            )}
          </tbody>
        </TableShell>

        {!isCancelled && (
          <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="mb-3 text-sm font-medium text-slate-700">
              Enregistrer un paiement manuel
            </h3>
            <EnrollmentPaymentForm enrollmentId={enrollment.id} />
          </div>
        )}
      </Card>
    </>
  );
}
