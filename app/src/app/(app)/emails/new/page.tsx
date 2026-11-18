import { requirePermission } from '@/lib/auth';
import { EmailTemplateForm } from '@/components/email-template-form';
import { PageHeader } from '@/components/ui';

export default async function NewEmailTemplatePage() {
  await requirePermission('email.write');

  return (
    <>
      <PageHeader title="Nouveau modèle d'email" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <EmailTemplateForm mode="create" />
      </div>
    </>
  );
}
