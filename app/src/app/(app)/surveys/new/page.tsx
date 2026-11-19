import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { SurveyForm } from '@/components/survey-form';
import { PageHeader } from '@/components/ui';

export default async function NewSurveyPage() {
  await requirePermission('questionnaire.write');

  const [trainings, questionnaires] = await Promise.all([
    prisma.training.findMany({
      where: { isArchived: false, isActive: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, reference: true },
    }),
    prisma.questionnaire.findMany({
      where: { isArchived: false },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ]);

  return (
    <>
      <PageHeader title="Nouvelle association" />
      <div className="max-w-2xl rounded-xl border border-slate-200 bg-white p-6">
        <SurveyForm mode="create" trainings={trainings} questionnaires={questionnaires} />
      </div>
    </>
  );
}
