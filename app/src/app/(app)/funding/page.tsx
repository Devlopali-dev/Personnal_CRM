import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const fundingStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  TO_CREATE: { label: 'À créer', tone: 'slate' },
  IN_PREPARATION: { label: 'En prép.', tone: 'blue' },
  SENT: { label: 'Envoyé', tone: 'blue' },
  PENDING: { label: 'En attente', tone: 'amber' },
  ACCEPTED: { label: 'Accepté', tone: 'green' },
  REJECTED: { label: 'Refusé', tone: 'red' },
  CANCELLED: { label: 'Annulé', tone: 'slate' },
};

const eur = (cents?: number | null) =>
  cents == null
    ? '—'
    : (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export default async function FundingPage() {
  await requirePermission('billing.read');

  const applications = await prisma.fundingApplication.findMany({
    where: { status: { not: 'CANCELLED' } },
    orderBy: { createdAt: 'desc' },
    include: {
      enrollment: { include: { student: true } },
      organization: true,
    },
  });

  return (
    <>
      <PageHeader
        title="Dossiers OPCO"
        actions={
          <Link href="/funding/new">
            <PrimaryButton>+ Nouveau dossier</PrimaryButton>
          </Link>
        }
      />
      <TableShell>
        <TableHead cols={['Réf', 'Étudiant', 'OPCO', 'Demandé', 'Accepté', 'Statut', 'Encaissé']} />
        <tbody className="divide-y divide-slate-200">
          {applications.map((a) => (
            <tr key={a.id} className="hover:bg-slate-50">
              <td className="p-3">
                <Link
                  href={`/funding/${a.id}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {a.dossierReference ?? '—'}
                </Link>
              </td>
              <td className="p-3 text-slate-600">
                {a.enrollment.student.lastName} {a.enrollment.student.firstName.charAt(0)}.
              </td>
              <td className="p-3 text-slate-600">{a.organization?.name ?? '—'}</td>
              <td className="p-3 text-slate-600">{eur(a.amountRequestedCents)}</td>
              <td className="p-3 text-slate-600">{eur(a.amountAcceptedCents)}</td>
              <td className="p-3">
                <Badge tone={fundingStatusLabels[a.status]?.tone ?? 'slate'}>
                  {fundingStatusLabels[a.status]?.label ?? a.status}
                </Badge>
              </td>
              <td className="p-3 text-slate-600">{eur(a.amountReceivedCents)}</td>
            </tr>
          ))}
          {applications.length === 0 && (
            <tr>
              <td colSpan={7} className="p-6 text-center text-slate-500">
                Aucun dossier OPCO.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
