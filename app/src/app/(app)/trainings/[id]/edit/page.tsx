import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { archiveTraining, restoreTraining } from '@/app/actions/trainings';
import { Badge, Card, PageHeader } from '@/components/ui';
import { TrainingForm } from '@/components/training-form';

export default async function EditTrainingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const training = await prisma.training.findUnique({ where: { id } });

  if (!training) notFound();

  return (
    <>
      <Link href="/trainings" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader
        title={training.name}
        subtitle={`Réf. ${training.reference}`}
        actions={
          training.isArchived ? (
            <form action={restoreTraining}>
              <input type="hidden" name="id" value={training.id} />
              <button
                type="submit"
                className="rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Restaurer
              </button>
            </form>
          ) : (
            <>
              <Badge tone={training.isActive ? 'green' : 'amber'}>
                {training.isActive ? 'Active' : 'Inactive'}
              </Badge>
              <form action={archiveTraining}>
                <input type="hidden" name="id" value={training.id} />
                <button
                  type="submit"
                  className="rounded-lg border px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  Archiver
                </button>
              </form>
            </>
          )
        }
      />
      <Card className="max-w-2xl p-6">
        <TrainingForm
          mode="edit"
          training={{
            id: training.id,
            name: training.name,
            reference: training.reference,
            description: training.description,
            publicTarget: training.publicTarget,
            prerequisites: training.prerequisites,
            durationHours: training.durationHours,
            priceCents: training.priceCents,
            pedagogicalMethods: training.pedagogicalMethods,
            skillsTargeted: training.skillsTargeted,
            evaluationMethods: training.evaluationMethods,
            isActive: training.isActive,
          }}
        />
      </Card>
    </>
  );
}
