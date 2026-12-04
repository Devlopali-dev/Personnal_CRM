import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { EnrollmentForm } from '@/components/enrollment-form';
import { PageHeader } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

export default async function NewEnrollmentPage() {
  await requirePermission('enrollment.write');

  const [students, trainings, sessions] = await Promise.all([
    prisma.student.findMany({
      where: { isArchived: false },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      take: 200,
      select: { id: true, lastName: true, firstName: true },
    }),
    prisma.training.findMany({
      where: { isArchived: false },
      orderBy: { name: 'asc' },
      take: 200,
      select: { id: true, name: true, reference: true },
    }),
    prisma.trainingSession.findMany({
      where: { status: { not: 'CANCELLED' } },
      orderBy: { startDate: 'asc' },
      take: 200,
      select: { id: true, trainingId: true, name: true, startDate: true },
    }),
  ]);

  const sessionLabels = sessions.map((s) => ({ ...s, label: fmtDate(s.startDate) }));

  return (
    <>
      <PageHeader title="Nouvelle inscription" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <EnrollmentForm
          mode="create"
          students={students}
          trainings={trainings}
          sessions={sessionLabels}
        />
      </div>
    </>
  );
}
