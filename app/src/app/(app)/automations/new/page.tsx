import { requirePermission } from '@/lib/auth';
import { IntegrationForm } from '@/components/integration-form';
import { PageHeader } from '@/components/ui';

export default async function NewIntegrationPage() {
  await requirePermission('automation.write');

  return (
    <>
      <PageHeader title="Nouvelle intégration" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <IntegrationForm mode="create" />
      </div>
    </>
  );
}
