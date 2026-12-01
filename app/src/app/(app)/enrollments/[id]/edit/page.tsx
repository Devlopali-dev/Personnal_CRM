import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { EnrollmentForm } from '@/components/enrollment-form';
import { PageHeader } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

export default async function EditEnrollmentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('enrollment.write');

  const { id } = await params;

  const [enrollment, students, trainings, sessions] = await Promise.all([
    prisma.enrollment.findUnique({
      where: { id },
      select: {
        id: true,
        studentId: true,
        trainingId: true,
        trainingSessionId: true,
        adminStatus: true,
        pedagogicalStatus: true,
        financialStatus: true,
        totalCents: true,
        student: { select: { lastName: true, firstName: true } },
        training: { select: { name: true, reference: true } },
      },
    }),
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

  if (!enrollment) notFound();

  const sessionLabels = sessions.map((s) => ({ ...s, label: fmtDate(s.startDate) }));

  return (
    <>
      <PageHeader
        title={`Inscription — ${enrollment.student.lastName} ${enrollment.student.firstName}`}
      />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <EnrollmentForm
          mode="edit"
          enrollment={enrollment}
          students={students}
          trainings={trainings}
          sessions={sessionLabels}
        />
      </div>
    </>
  );
}
