import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { ReferenceForm, type LinkableOptions } from '@/components/reference-form';
import { PageHeader } from '@/components/ui';

async function loadOptions(): Promise<LinkableOptions> {
  const [students, trainings, sessions, enrollments] = await Promise.all([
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
      select: { id: true, name: true },
    }),
    prisma.trainingSession.findMany({
      orderBy: { name: 'asc' },
      take: 200,
      select: { id: true, name: true },
    }),
    prisma.enrollment.findMany({
      orderBy: { createdAt: 'desc' },
      take: 50,
      select: { id: true, student: { select: { lastName: true, firstName: true } } },
    }),
  ]);

  return {
    students: students.map((s) => ({ id: s.id, label: `${s.lastName} ${s.firstName}` })),
    trainings: trainings.map((t) => ({ id: t.id, label: t.name })),
    sessions: sessions.map((s) => ({ id: s.id, label: s.name ?? 'Session' })),
    enrollments: enrollments.map((en) => ({
      id: en.id,
      label: `${en.student.lastName} ${en.student.firstName}`,
    })),
  };
}

export default async function NewReferencePage() {
  await requirePermission('communication.write');
  const options = await loadOptions();

  return (
    <>
      <PageHeader title="Nouvelle référence Mattermost" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <ReferenceForm mode="create" options={options} />
      </div>
    </>
  );
}
