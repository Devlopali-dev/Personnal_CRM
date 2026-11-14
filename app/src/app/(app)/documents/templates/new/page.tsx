import { requirePermission } from '@/lib/auth';
import { TemplateForm } from '@/components/template-form';
import { PageHeader } from '@/components/ui';

export default async function NewTemplatePage() {
  await requirePermission('document.write');

  return (
    <>
      <PageHeader title="Nouveau modèle" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <TemplateForm mode="create" />
      </div>
    </>
  );
}
