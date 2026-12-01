import Link from 'next/link';
import { prisma } from '@/lib/db';
import { Badge, Card, PageHeader, Pagination, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

const PAGE_SIZE = 25;

const adminLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  RECEIVED: { label: 'Reçu', tone: 'blue' },
  INCOMPLETE: { label: 'Incomplet', tone: 'red' },
  AWAITING_FUNDING: { label: 'Att. financement', tone: 'amber' },
  VALIDATED: { label: 'Validé', tone: 'green' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminé', tone: 'slate' },
  CANCELLED: { label: 'Annulé', tone: 'red' },
};

const pedLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  NOT_STARTED: { label: 'NC', tone: 'slate' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminé', tone: 'green' },
  ABANDONED: { label: 'Abandon', tone: 'red' },
};

const finLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  UNPAID: { label: 'Impayé', tone: 'red' },
  PARTIALLY_PAID: { label: 'Partiel', tone: 'amber' },
  PAID: { label: 'Payé', tone: 'green' },
};

export default async function EnrollmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, Number(pageParam) || 1);

  const where = { adminStatus: { not: 'CANCELLED' as const } };

  const [total, enrollments] = await prisma.$transaction([
    prisma.enrollment.count({ where }),
    prisma.enrollment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        student: true,
        training: true,
        session: true,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Inscriptions"
        actions={
          <Link href="/enrollments/new">
            <PrimaryButton>+ Nouvelle inscription</PrimaryButton>
          </Link>
        }
      />
      <TableShell>
        <TableHead cols={['Étudiant', 'Formation', 'Session', 'Admin', 'Pédago', 'Financier']} />
        <tbody className="divide-y divide-slate-200">
          {enrollments.map((e) => (
            <tr key={e.id} className="cursor-pointer hover:bg-slate-50">
              <td className="p-3">
                <Link
                  href={`/enrollments/${e.id}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {e.student.lastName} {e.student.firstName.charAt(0)}.
                </Link>
              </td>
              <td className="p-3 text-slate-600">{e.training.name}</td>
              <td className="p-3 text-slate-600">
                {e.session?.name ?? fmtDate(e.session?.startDate) ?? '—'}
              </td>
              <td className="p-3">
                <Badge tone={adminLabels[e.adminStatus]?.tone ?? 'slate'}>
                  {adminLabels[e.adminStatus]?.label ?? e.adminStatus}
                </Badge>
              </td>
              <td className="p-3">
                <Badge tone={pedLabels[e.pedagogicalStatus]?.tone ?? 'slate'}>
                  {pedLabels[e.pedagogicalStatus]?.label ?? e.pedagogicalStatus}
                </Badge>
              </td>
              <td className="p-3">
                <Badge tone={finLabels[e.financialStatus]?.tone ?? 'slate'}>
                  {finLabels[e.financialStatus]?.label ?? e.financialStatus}
                </Badge>
              </td>
            </tr>
          ))}
          {enrollments.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-slate-500">
                Aucune inscription.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        basePath="/enrollments"
        noun={total > 1 ? 'inscriptions' : 'inscription'}
      />

      <Card className="mt-4 border border-blue-200 bg-blue-50 p-4 text-sm">
        <span className="font-semibold text-slate-800">Statuts distincts :</span>{' '}
        <span className="text-slate-700">
          administratif (inscription), pédagogique (formation), financier (paiement) — conformes à
          DATABASE.md.
        </span>
      </Card>
    </>
  );
}
