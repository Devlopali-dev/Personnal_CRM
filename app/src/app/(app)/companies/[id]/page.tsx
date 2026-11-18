import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { canAsync, Role } from '@/lib/rbac';
import { archiveCompany, restoreCompany } from '@/app/actions/companies';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const fmtDate = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function CompanyDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission('company.read');
  const canWrite = await canAsync(user.role as Role, 'company.write');
  const { id } = await params;

  const company = await prisma.company.findUnique({
    where: { id },
    include: {
      students: {
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      },
    },
  });

  if (!company) notFound();

  return (
    <>
      <Link href="/companies" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader
        title={company.name}
        actions={
          <>
            {canWrite && (
              <Link href={`/companies/${company.id}/edit`}>
                <PrimaryButton>Modifier</PrimaryButton>
              </Link>
            )}
            {canWrite &&
              (company.isArchived ? (
                <form action={restoreCompany}>
                  <input type="hidden" name="id" value={company.id} />
                  <GhostButton>Restaurer</GhostButton>
                </form>
              ) : (
                <form action={archiveCompany}>
                  <input type="hidden" name="id" value={company.id} />
                  <GhostButton>Archiver</GhostButton>
                </form>
              ))}
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          <div className="flex justify-between">
            <dt className="text-slate-500">SIRET</dt>
            <dd className="font-medium text-slate-900">{company.siret ?? '—'}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Statut</dt>
            <dd>
              <Badge tone={company.isArchived ? 'slate' : 'green'}>
                {company.isArchived ? 'Archivé' : 'Active'}
              </Badge>
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Adresse</dt>
            <dd className="font-medium text-slate-900">
              {[company.address, company.postalCode, company.city].filter(Boolean).join(', ') || '—'}
            </dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Créé le</dt>
            <dd className="font-medium text-slate-900">{fmtDate(company.createdAt)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Email de contact</dt>
            <dd className="font-medium text-slate-900">{company.contactEmail ?? '—'}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-500">Téléphone</dt>
            <dd className="font-medium text-slate-900">{company.contactPhone ?? '—'}</dd>
          </div>
        </dl>
      </Card>

      <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-500">Étudiants</h2>
      <TableShell>
        <TableHead cols={['Étudiant', 'Email', 'Poste']} />
        <tbody className="divide-y divide-slate-200">
          {company.students.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/students/${s.id}`} className="hover:text-blue-600 hover:underline">
                  {s.lastName} {s.firstName}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{s.email ?? '—'}</td>
              <td className="p-3 text-slate-600">{s.jobTitle ?? '—'}</td>
            </tr>
          ))}
          {company.students.length === 0 && (
            <tr>
              <td colSpan={3} className="p-6 text-center text-slate-500">
                Aucun étudiant rattaché.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
