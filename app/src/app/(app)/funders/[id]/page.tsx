import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { canAsync, Role } from '@/lib/rbac';
import { archiveFunder, restoreFunder } from '@/app/actions/funders';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDateLong } from '@/lib/dates';

const typeLabels: Record<string, string> = {
  CPF: 'CPF',
  OPCO: 'OPCO',
  COMPANY: 'Entreprise',
  PRIVATE: 'Privé',
};

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  TO_CREATE: { label: 'À créer', tone: 'slate' },
  IN_PREPARATION: { label: 'En préparation', tone: 'blue' },
  SENT: { label: 'Envoyé', tone: 'blue' },
  PENDING: { label: 'En attente', tone: 'amber' },
  ACCEPTED: { label: 'Accepté', tone: 'green' },
  REJECTED: { label: 'Refusé', tone: 'red' },
  CANCELLED: { label: 'Annulé', tone: 'slate' },
};

const dateFmt = (d?: Date | null) =>
  d ? fmtDateLong(d) : '—';

export default async function FunderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission('billing.read');
  const canWrite = await canAsync(user.role as Role, 'billing.write');
  const { id } = await params;

  const funder = await prisma.fundingOrganization.findUnique({
    where: { id },
    include: {
      fundingApplications: {
        orderBy: { createdAt: 'desc' },
        include: {
          enrollment: {
            include: { student: true, training: true },
          },
        },
      },
    },
  });

  if (!funder) notFound();

  return (
    <>
      <Link href="/funders" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader
        title={funder.name}
        actions={
          <>
            {canWrite && (
              <Link href={`/funders/${funder.id}/edit`}>
                <PrimaryButton>Modifier</PrimaryButton>
              </Link>
            )}
            {canWrite &&
              (funder.isArchived ? (
                <form action={restoreFunder}>
                  <input type="hidden" name="id" value={funder.id} />
                  <GhostButton>Restaurer</GhostButton>
                </form>
              ) : (
                <form action={archiveFunder}>
                  <input type="hidden" name="id" value={funder.id} />
                  <GhostButton>Archiver</GhostButton>
                </form>
              ))}
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div className="flex justify-between">
            <dt className="text-slate-500">Type</dt>
            <dd className="font-medium text-slate-900">{typeLabels[funder.type] ?? funder.type}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Statut</dt>
            <dd>
              <Badge tone={funder.isArchived ? 'slate' : 'green'}>
                {funder.isArchived ? 'Archivé' : 'Actif'}
              </Badge>
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Référence</dt>
            <dd className="font-medium text-slate-900">{funder.reference ?? '—'}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Créé le</dt>
            <dd className="font-medium text-slate-900">{dateFmt(funder.createdAt)}</dd>
          </div>
        </dl>
      </Card>

      <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-500">Dossiers de financement</h2>
      <TableShell>
        <TableHead cols={['Étudiant', 'Formation', 'Référence', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {funder.fundingApplications.map((a) => (
            <tr key={a.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                {a.enrollment.student.lastName} {a.enrollment.student.firstName}
              </td>
              <td className="p-3 text-slate-600">{a.enrollment.training.name}</td>
              <td className="p-3 text-slate-600">
                {a.dossierReference ? (
                  <Link
                    href={`/funding/${a.id}`}
                    className="hover:text-blue-600 hover:underline"
                  >
                    {a.dossierReference}
                  </Link>
                ) : (
                  '—'
                )}
              </td>
              <td className="p-3">
                <Badge tone={statusLabels[a.status]?.tone ?? 'slate'}>
                  {statusLabels[a.status]?.label ?? a.status}
                </Badge>
              </td>
            </tr>
          ))}
          {funder.fundingApplications.length === 0 && (
            <tr>
              <td colSpan={4} className="p-6 text-center text-slate-500">
                Aucun dossier de financement rattaché.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
