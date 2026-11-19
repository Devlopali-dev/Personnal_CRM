import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { cancelFundingApplication, uncancelFundingApplication } from '@/app/actions/funding';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';
import { fmtDateLong } from '@/lib/dates';

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  TO_CREATE: { label: 'À créer', tone: 'slate' },
  IN_PREPARATION: { label: 'En préparation', tone: 'blue' },
  SENT: { label: 'Envoyé', tone: 'blue' },
  PENDING: { label: 'En attente', tone: 'amber' },
  ACCEPTED: { label: 'Accepté', tone: 'green' },
  REJECTED: { label: 'Refusé', tone: 'red' },
  CANCELLED: { label: 'Annulé', tone: 'slate' },
};

const typeLabels: Record<string, string> = {
  CPF: 'CPF',
  OPCO: 'OPCO',
  COMPANY: 'Entreprise',
  PRIVATE: 'Privé',
};

const eur = (cents?: number | null) =>
  cents == null
    ? '—'
    : (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

const dateFmt = (d?: Date | null) =>
  d ? fmtDateLong(d) : '—';

export default async function FundingApplicationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('billing.read');

  const { id } = await params;

  const app = await prisma.fundingApplication.findUnique({
    where: { id },
    include: {
      enrollment: { include: { student: true, training: true } },
      organization: true,
    },
  });

  if (!app) notFound();

  const isCancelled = app.status === 'CANCELLED';

  return (
    <>
      <PageHeader
        title={app.dossierReference ?? 'Dossier de financement'}
        actions={
          <>
            {isCancelled ? (
              <form action={uncancelFundingApplication}>
                <input type="hidden" name="id" value={app.id} />
                <PrimaryButton>Réactiver</PrimaryButton>
              </form>
            ) : (
              <form action={cancelFundingApplication}>
                <input type="hidden" name="id" value={app.id} />
                <GhostButton>Annuler le dossier</GhostButton>
              </form>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Inscription
          </h2>
          <p className="text-lg font-medium text-slate-900">
            {app.enrollment.student.lastName} {app.enrollment.student.firstName}
          </p>
          <p className="text-sm text-slate-600">{app.enrollment.training.name}</p>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Financement
          </h2>
          <Badge tone={statusLabels[app.status]?.tone ?? 'slate'}>
            {statusLabels[app.status]?.label ?? app.status}
          </Badge>
          <p className="mt-2 text-sm text-slate-600">
            {typeLabels[app.type] ?? app.type} · {app.organization?.name ?? 'Organisme libre'}
          </p>
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Montants</h2>
        <dl className="grid grid-cols-3 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Demandé</dt>
            <dd className="text-lg font-semibold text-slate-900">{eur(app.amountRequestedCents)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Accepté</dt>
            <dd className="text-lg font-semibold text-slate-900">{eur(app.amountAcceptedCents)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Encaissé</dt>
            <dd className="text-lg font-semibold text-slate-900">{eur(app.amountReceivedCents)}</dd>
          </div>
        </dl>
      </Card>

      <Card className="mt-4 p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Détails</h2>
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Demande</dt>
            <dd className="font-medium text-slate-900">{dateFmt(app.requestDate)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Acceptation</dt>
            <dd className="font-medium text-slate-900">{dateFmt(app.acceptanceDate)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Facture</dt>
            <dd className="font-medium text-slate-900">
              {app.invoiceNumber ?? '—'} · {dateFmt(app.invoiceDate)}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Encaissement</dt>
            <dd className="font-medium text-slate-900">{dateFmt(app.receivedDate)}</dd>
          </div>
          {app.comments && (
            <div className="col-span-2">
              <dt className="text-slate-500">Commentaires</dt>
              <dd className="whitespace-pre-wrap text-slate-900">{app.comments}</dd>
            </div>
          )}
        </dl>
      </Card>
    </>
  );
}
