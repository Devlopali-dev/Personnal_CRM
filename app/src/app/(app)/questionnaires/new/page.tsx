import { requirePermission } from '@/lib/auth';
import { QuestionnaireForm } from '@/components/questionnaire-form';
import { PageHeader } from '@/components/ui';

export default async function NewQuestionnairePage() {
  await requirePermission('questionnaire.write');

  return (
    <>
      <PageHeader title="Nouveau questionnaire" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <QuestionnaireForm mode="create" />
      </div>
    </>
  );
}
