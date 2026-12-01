import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, GhostButton, PageHeader, Pagination, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

const PAGE_SIZE = 25;

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PREPARATION: { label: 'Préparation', tone: 'amber' },
  OPEN: { label: 'Ouverte', tone: 'green' },
  FULL: { label: 'Complète', tone: 'red' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminée', tone: 'slate' },
  CANCELLED: { label: 'Annulée', tone: 'red' },
};

export default async function SessionsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePermission('session.read');

  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, Number(pageParam) || 1);

  const where = { status: { not: 'CANCELLED' as const } };

  const [total, sessions] = await prisma.$transaction([
    prisma.trainingSession.count({ where }),
    prisma.trainingSession.findMany({
      where,
      orderBy: { startDate: 'desc' },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { training: true, _count: { select: { enrollments: true } } },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Sessions de formation"
        actions={
          <>
            <Link href="/sessions/calendar">
              <GhostButton>Calendrier</GhostButton>
            </Link>
            <Link href="/sessions/new">
              <PrimaryButton>+ Nouvelle session</PrimaryButton>
            </Link>
          </>
        }
      />
      <TableShell>
        <TableHead cols={['Session', 'Formation', 'Début', 'Fin', 'Capacité', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {sessions.map((s) => (
            <tr key={s.id} className="cursor-pointer hover:bg-slate-50">
              <td className="p-3">
                <Link
                  href={`/sessions/${s.id}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {s.name ?? fmtDate(s.startDate)}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{s.training.name}</td>
              <td className="p-3 text-slate-600">{fmtDate(s.startDate)}</td>
              <td className="p-3 text-slate-600">{fmtDate(s.endDate)}</td>
              <td className="p-3 text-slate-600">
                {s._count.enrollments}/{s.capacity}
              </td>
              <td className="p-3">
                <Badge tone={statusLabels[s.status]?.tone ?? 'slate'}>
                  {statusLabels[s.status]?.label ?? s.status}
                </Badge>
              </td>
            </tr>
          ))}
          {sessions.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-slate-500">
                Aucune session.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        basePath="/sessions"
        noun={total > 1 ? 'sessions' : 'session'}
      />
    </>
  );
}
