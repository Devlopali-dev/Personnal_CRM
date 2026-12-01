import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { WaitlistForm } from '@/components/waitlist-form';
import { PageHeader } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

export default async function NewWaitlistEntryPage() {
  await requirePermission('session.write');

  const [students, sessions] = await Promise.all([
    prisma.student.findMany({
      where: { isArchived: false },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      take: 200,
      select: { id: true, lastName: true, firstName: true },
    }),
    prisma.trainingSession.findMany({
      where: { status: { not: 'CANCELLED' } },
      orderBy: { startDate: 'desc' },
      take: 200,
      select: { id: true, name: true, startDate: true },
    }),
  ]);

  const sessionLabels = sessions.map((s) => ({ ...s, label: fmtDate(s.startDate) }));

  return (
    <>
      <PageHeader title="Ajouter un étudiant en liste d'attente" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <WaitlistForm mode="create" students={students} sessions={sessionLabels} />
      </div>
    </>
  );
}
