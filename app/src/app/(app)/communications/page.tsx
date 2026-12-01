import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Card, PageHeader, Pagination, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const PAGE_SIZE = 25;

const commTypeLabels: Record<string, string> = {
  PRIVATE_MESSAGE: 'Message privé',
  STUDENT_CHANNEL: 'Canal étudiant',
  TRAINING_CHANNEL: 'Canal formation',
  SESSION_CHANNEL: 'Canal session',
};

export default async function CommunicationsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePermission('communication.read');

  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, Number(pageParam) || 1);

  const [total, refs] = await prisma.$transaction([
    prisma.communicationReference.count(),
    prisma.communicationReference.findMany({
      orderBy: { name: 'asc' },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        students: { include: { student: true } },
        trainings: { include: { training: true } },
        sessions: { include: { session: true } },
        enrollments: { include: { enrollment: { include: { student: true } } } },
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const linkedLabel = (r: (typeof refs)[number]) => {
    if (r.students.length)
      return `${r.students[0].student.lastName} ${r.students[0].student.firstName}`;
    if (r.trainings.length) return r.trainings[0].training.name;
    if (r.sessions.length) return r.sessions[0].session.name ?? 'Session';
    if (r.enrollments.length)
      return `${r.enrollments[0].enrollment.student.lastName} ${r.enrollments[0].enrollment.student.firstName}`;
    return '—';
  };

  return (
    <>
      <PageHeader
        title="Communications (Mattermost)"
        actions={
          <Link href="/communications/new">
            <PrimaryButton>+ Nouvelle référence</PrimaryButton>
          </Link>
        }
      />
      <TableShell>
        <TableHead cols={['Référence', 'Type', 'Lié à', 'Lien']} />
        <tbody className="divide-y divide-slate-200">
          {refs.map((r) => (
            <tr key={r.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link
                  href={`/communications/${r.id}`}
                  className="hover:text-blue-600 hover:underline"
                >
                  {r.name}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{commTypeLabels[r.type] ?? r.type}</td>
              <td className="p-3 text-slate-600">{linkedLabel(r)}</td>
              <td className="p-3">
                <a
                  href={r.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  Ouvrir dans Mattermost ↗
                </a>
              </td>
            </tr>
          ))}
          {refs.length === 0 && (
            <tr>
              <td colSpan={4} className="p-6 text-center text-slate-500">
                Aucune communication.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        basePath="/communications"
        noun={total > 1 ? 'références' : 'référence'}
      />
      <Card className="mt-3 p-3 text-xs text-slate-500">
        Références uniquement (nom + URL) — pas de duplication du contenu. Aucune API Mattermost en
        V1.
      </Card>
    </>
  );
}
