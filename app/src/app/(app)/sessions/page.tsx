import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PREPARATION: { label: 'Préparation', tone: 'amber' },
  OPEN: { label: 'Ouverte', tone: 'green' },
  FULL: { label: 'Complète', tone: 'red' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminée', tone: 'slate' },
  CANCELLED: { label: 'Annulée', tone: 'red' },
};

export default async function SessionsPage() {
  await requirePermission('session.read');

  const sessions = await prisma.trainingSession.findMany({
    where: { status: { not: 'CANCELLED' } },
    orderBy: { startDate: 'desc' },
    include: { training: true, _count: { select: { enrollments: true } } },
  });

  return (
    <>
      <PageHeader
        title="Sessions de formation"
        actions={
          <Link href="/sessions/new">
            <PrimaryButton>+ Nouvelle session</PrimaryButton>
          </Link>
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
                  {s.name ?? s.startDate.toLocaleDateString('fr-FR')}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{s.training.name}</td>
              <td className="p-3 text-slate-600">{s.startDate.toLocaleDateString('fr-FR')}</td>
              <td className="p-3 text-slate-600">{s.endDate.toLocaleDateString('fr-FR')}</td>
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
    </>
  );
}
