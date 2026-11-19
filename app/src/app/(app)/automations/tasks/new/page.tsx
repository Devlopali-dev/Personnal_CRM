import { requirePermission } from '@/lib/auth';
import { TaskForm } from '@/components/task-form';
import { PageHeader } from '@/components/ui';

export default async function NewTaskPage() {
  await requirePermission('automation.write');

  return (
    <>
      <PageHeader title="Créer une tâche" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <TaskForm />
      </div>
    </>
  );
}
