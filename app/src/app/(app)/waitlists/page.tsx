import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, Pagination, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

const PAGE_SIZE = 25;

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  WAITING: { label: 'En attente', tone: 'amber' },
  OFFERED: { label: 'Proposée', tone: 'blue' },
  ACCEPTED: { label: 'Acceptée', tone: 'green' },
  DECLINED: { label: 'Refusée', tone: 'red' },
  CANCELLED: { label: 'Annulée', tone: 'slate' },
};

export default async function WaitlistsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePermission('session.read');

  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, Number(pageParam) || 1);

  const [total, entries] = await prisma.$transaction([
    prisma.waitlistEntry.count(),
    prisma.waitlistEntry.findMany({
      orderBy: [{ session: { startDate: 'desc' } }, { position: 'asc' }],
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        session: { include: { training: true } },
        student: true,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Listes d'attente"
        subtitle="Étudiants en attente d'une place sur une session."
        actions={
          <Link href="/waitlists/new">
            <PrimaryButton>+ Ajouter un étudiant</PrimaryButton>
          </Link>
        }
      />

      <TableShell>
        <TableHead cols={['Session', 'Étudiant', 'Début', 'Position', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {entries.map((e) => (
            <tr key={e.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/sessions/${e.session.id}`} className="hover:text-blue-600 hover:underline">
                  {e.session.name ?? fmtDate(e.session.startDate)}
                </Link>
                <span className="ml-1 text-xs text-slate-400">({e.session.training.name})</span>
              </td>
              <td className="p-3 text-slate-600">
                <Link href={`/students/${e.student.id}`} className="hover:text-blue-600 hover:underline">
                  {e.student.lastName} {e.student.firstName}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{fmtDate(e.session.startDate)}</td>
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/waitlists/${e.id}`} className="hover:text-blue-600 hover:underline">
                  {e.position}
                </Link>
              </td>
              <td className="p-3">
                <Badge tone={statusLabels[e.status]?.tone ?? 'slate'}>
                  {statusLabels[e.status]?.label ?? e.status}
                </Badge>
              </td>
            </tr>
          ))}
          {entries.length === 0 && (
            <tr>
              <td colSpan={5} className="p-6 text-center text-slate-500">
                Aucune entrée en liste d&apos;attente.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        basePath="/waitlists"
        noun={total > 1 ? 'entrées' : 'entrée'}
      />
    </>
  );
}
