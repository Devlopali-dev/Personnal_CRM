import { requirePermission } from '@/lib/auth';
import { QualityActionForm } from '@/components/quality-action-form';
import { PageHeader } from '@/components/ui';

export default async function NewQualityActionPage() {
  await requirePermission('quality.write');

  return (
    <>
      <PageHeader title="Nouvelle action d’amélioration" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <QualityActionForm mode="create" />
      </div>
    </>
  );
}
