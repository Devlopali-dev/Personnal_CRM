import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { SessionForm } from '@/components/session-form';
import { PageHeader } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

export default async function EditSessionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('session.write');

  const { id } = await params;

  const [session, trainings] = await Promise.all([
    prisma.trainingSession.findUnique({
      where: { id },
      select: {
        id: true,
        trainingId: true,
        name: true,
        startDate: true,
        endDate: true,
        capacity: true,
        status: true,
        notes: true,
      },
    }),
    prisma.training.findMany({
      where: { isArchived: false },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, reference: true },
    }),
  ]);

  if (!session) notFound();

  return (
    <>
      <PageHeader title={`Modifier — ${session.name ?? fmtDate(session.startDate)}`} />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <SessionForm mode="edit" session={session} trainings={trainings} />
      </div>
    </>
  );
}
