import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { QuestionnaireForm } from '@/components/questionnaire-form';
import { PageHeader } from '@/components/ui';

export default async function EditQuestionnairePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('questionnaire.write');

  const { id } = await params;

  const questionnaire = await prisma.questionnaire.findUnique({
    where: { id },
    include: {
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 1,
        include: { questions: { orderBy: { order: 'asc' } } },
      },
    },
  });

  if (!questionnaire) notFound();

  const version = questionnaire.versions[0];

  return (
    <>
      <PageHeader title={`Modifier ${questionnaire.name}`} />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <QuestionnaireForm
          mode="edit"
          questionnaire={{
            id: questionnaire.id,
            name: questionnaire.name,
            description: questionnaire.description,
            questions: version?.questions ?? [],
          }}
        />
      </div>
    </>
  );
}
