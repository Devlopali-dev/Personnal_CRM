import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { SessionForm } from '@/components/session-form';
import { PageHeader } from '@/components/ui';

export default async function NewSessionPage() {
  await requirePermission('session.write');

  const trainings = await prisma.training.findMany({
    where: { isArchived: false },
    orderBy: { name: 'asc' },
    select: { id: true, name: true, reference: true },
  });

  return (
    <>
      <PageHeader title="Nouvelle session" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <SessionForm mode="create" trainings={trainings} />
      </div>
    </>
  );
}
