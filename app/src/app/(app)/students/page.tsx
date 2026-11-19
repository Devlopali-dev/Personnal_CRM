import Link from 'next/link';
import { prisma } from '@/lib/db';
import { Badge, GhostButton, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const PAGE_SIZE = 25;

const adminStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  RECEIVED: { label: 'Reçu', tone: 'blue' },
  INCOMPLETE: { label: 'Incomplet', tone: 'red' },
  AWAITING_FUNDING: { label: 'En attente financement', tone: 'amber' },
  VALIDATED: { label: 'Validé', tone: 'green' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminé', tone: 'slate' },
  CANCELLED: { label: 'Annulé', tone: 'red' },
};

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, Number(pageParam) || 1);

  const [total, students] = await prisma.$transaction([
    prisma.student.count({ where: { isArchived: false } }),
    prisma.student.findMany({
      where: { isArchived: false },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        company: true,
        enrollments: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          include: { training: true },
        },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Étudiants"
        actions={
          <>
            <Link href="/students/duplicates">
              <GhostButton>Doublons</GhostButton>
            </Link>
            <Link href="/api/exports/students">
              <GhostButton>Exporter CSV</GhostButton>
            </Link>
            <Link href="/students/new">
              <PrimaryButton>+ Nouvel étudiant</PrimaryButton>
            </Link>
          </>
        }
      />
      <TableShell>
        <TableHead cols={['', 'Nom', 'Email', 'Entreprise', 'Formation', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {students.map((s) => {
            const status = adminStatusLabels[s.enrollments[0]?.adminStatus ?? 'RECEIVED'];
            return (
              <tr key={s.id} className="cursor-pointer hover:bg-slate-50">
                <td className="p-3">
                  <input type="checkbox" className="accent-blue-600" />
                </td>
                <td className="p-3 font-medium text-slate-900">
                  <Link href={`/students/${s.id}`}>
                    {s.lastName}, {s.firstName}
                  </Link>
                </td>
                <td className="p-3 text-slate-600">{s.email ?? '—'}</td>
                <td className="p-3 text-slate-600">{s.company?.name ?? '—'}</td>
                <td className="p-3 text-slate-600">{s.enrollments[0]?.training.name ?? '—'}</td>
                <td className="p-3">
                  <Badge tone={status.tone}>{status.label}</Badge>
                </td>
              </tr>
            );
          })}
          {students.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-slate-500">
                Aucun étudiant.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>

      {totalPages > 1 && (
        <nav className="mt-4 flex items-center justify-between">
          <p className="text-sm text-slate-500">
            {total} étudiant{total > 1 ? 's' : ''}
          </p>
          <div className="flex gap-2">
            {currentPage > 1 && (
              <Link href={`/students?page=${currentPage - 1}`}>
                <GhostButton>Précédent</GhostButton>
              </Link>
            )}
            {currentPage < totalPages && (
              <Link href={`/students?page=${currentPage + 1}`}>
                <GhostButton>Suivant</GhostButton>
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
