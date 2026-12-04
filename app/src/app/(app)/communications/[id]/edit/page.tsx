import { notFound } from 'next/navigation';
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

export default async function EditReferencePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('communication.write');

  const { id } = await params;

  const reference = await prisma.communicationReference.findUnique({
    where: { id },
    include: {
      students: { take: 1 },
      trainings: { take: 1 },
      sessions: { take: 1 },
      enrollments: { take: 1 },
    },
  });

  if (!reference) notFound();

  const options = await loadOptions();

  return (
    <>
      <PageHeader title={`Modifier ${reference.name}`} />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <ReferenceForm
          mode="edit"
          options={options}
          reference={{
            id: reference.id,
            name: reference.name,
            type: reference.type,
            url: reference.url,
            externalId: reference.externalId,
            description: reference.description,
            studentId: reference.students[0]?.studentId ?? null,
            trainingId: reference.trainings[0]?.trainingId ?? null,
            sessionId: reference.sessions[0]?.sessionId ?? null,
            enrollmentId: reference.enrollments[0]?.enrollmentId ?? null,
          }}
        />
      </div>
    </>
  );
}
