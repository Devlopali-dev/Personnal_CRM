import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const typeLabels: Record<string, string> = {
  CPF: 'CPF',
  OPCO: 'OPCO',
  COMPANY: 'Entreprise',
  PRIVATE: 'Privé',
};

export default async function FundersPage() {
  await requirePermission('billing.read');

  const funders = await prisma.fundingOrganization.findMany({
    orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
    take: 100,
    include: {
      _count: { select: { fundingApplications: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Financeurs"
        subtitle="Organismes financeurs (OPCO, CPF, entreprises…)."
        actions={
          <Link href="/funders/new">
            <PrimaryButton>+ Nouvel organisme</PrimaryButton>
          </Link>
        }
      />

      <TableShell>
        <TableHead cols={['Organisme', 'Type', 'Référence', 'Dossiers', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {funders.map((f) => (
            <tr key={f.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/funders/${f.id}`} className="hover:text-blue-600 hover:underline">
                  {f.name}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{typeLabels[f.type] ?? f.type}</td>
              <td className="p-3 text-slate-600">{f.reference ?? '—'}</td>
              <td className="p-3 text-slate-600">{f._count.fundingApplications}</td>
              <td className="p-3">
                <Badge tone={f.isArchived ? 'slate' : 'green'}>
                  {f.isArchived ? 'Archivé' : 'Actif'}
                </Badge>
              </td>
            </tr>
          ))}
          {funders.length === 0 && (
            <tr>
              <td colSpan={5} className="p-6 text-center text-slate-500">
                Aucun organisme financeur.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
