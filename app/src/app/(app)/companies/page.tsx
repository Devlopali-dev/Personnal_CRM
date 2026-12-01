import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

export default async function CompaniesPage() {
  await requirePermission('company.read');

  const companies = await prisma.company.findMany({
    orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
    take: 100,
    include: {
      _count: { select: { students: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Entreprises"
        subtitle="Fiches entreprises clientes et SIRET."
        actions={
          <Link href="/companies/new">
            <PrimaryButton>+ Nouvelle entreprise</PrimaryButton>
          </Link>
        }
      />

      <TableShell>
        <TableHead cols={['Entreprise', 'SIRET', 'Ville', 'Contact', 'Étudiants', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {companies.map((c) => (
            <tr key={c.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/companies/${c.id}`} className="hover:text-blue-600 hover:underline">
                  {c.name}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{c.siret ?? '—'}</td>
              <td className="p-3 text-slate-600">{[c.postalCode, c.city].filter(Boolean).join(' ') || '—'}</td>
              <td className="p-3 text-slate-600">
                {c.contactEmail ?? '—'}
                {c.contactPhone && <span className="ml-1 text-xs text-slate-400">({c.contactPhone})</span>}
              </td>
              <td className="p-3 text-slate-600">{c._count.students}</td>
              <td className="p-3">
                <Badge tone={c.isArchived ? 'slate' : 'green'}>
                  {c.isArchived ? 'Archivé' : 'Active'}
                </Badge>
              </td>
            </tr>
          ))}
          {companies.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-slate-500">
                Aucune entreprise.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
