import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { SurveyForm } from '@/components/survey-form';
import { PageHeader } from '@/components/ui';

export default async function EditSurveyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('questionnaire.write');

  const { id } = await params;

  const [survey, trainings, questionnaires] = await Promise.all([
    prisma.trainingSurvey.findUnique({ where: { id } }),
    prisma.training.findMany({
      where: { isArchived: false },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, reference: true },
    }),
    prisma.questionnaire.findMany({
      where: { isArchived: false },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ]);

  if (!survey) notFound();

  if (!trainings.some((t) => t.id === survey.trainingId)) {
    const linked = await prisma.training.findUnique({
      where: { id: survey.trainingId },
      select: { id: true, name: true, reference: true },
    });
    if (linked) trainings.push(linked);
  }

  if (!questionnaires.some((q) => q.id === survey.questionnaireId)) {
    const linked = await prisma.questionnaire.findUnique({
      where: { id: survey.questionnaireId },
      select: { id: true, name: true },
    });
    if (linked) questionnaires.push(linked);
  }

  return (
    <>
      <PageHeader title="Modifier l'association" />
      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
        <SurveyForm
          mode="edit"
          survey={survey}
          trainings={trainings}
          questionnaires={questionnaires}
        />
      </div>
    </>
  );
}
