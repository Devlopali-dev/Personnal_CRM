import { requirePermission } from '@/lib/auth';
import { FunderForm } from '@/components/funder-form';
import { PageHeader } from '@/components/ui';

export default async function NewFunderPage() {
  await requirePermission('billing.write');

  return (
    <>
      <PageHeader title="Nouvel organisme financeur" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <FunderForm mode="create" />
      </div>
    </>
  );
}
