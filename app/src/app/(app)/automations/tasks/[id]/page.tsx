import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { retryTask, deleteTask } from '@/app/actions/tasks';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';
import { TASK_STATUS_LABELS } from '@/lib/task-status';

const fmtDateTime = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function TaskDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('automation.read');

  const { id } = await params;

  const task = await prisma.task.findUnique({
    where: { id },
    include: { createdBy: { select: { name: true, email: true } } },
  });
  if (!task) notFound();

  const retryable = task.status === 'FAILED' || task.status === 'GIVEN_UP';

  return (
    <>
      <PageHeader
        title={`Tâche ${task.type}`}
        actions={
          <>
            {retryable && (
              <form action={retryTask}>
                <input type="hidden" name="id" value={task.id} />
                <PrimaryButton>Relancer</PrimaryButton>
              </form>
            )}
            <form action={deleteTask}>
              <input type="hidden" name="id" value={task.id} />
              <GhostButton>Supprimer</GhostButton>
            </form>
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Type</dt>
            <dd className="font-medium text-slate-900">{task.type}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Statut</dt>
            <dd>
              <Badge tone={TASK_STATUS_LABELS[task.status]?.tone ?? 'slate'}>
                {TASK_STATUS_LABELS[task.status]?.label ?? task.status}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Tentatives</dt>
            <dd className="font-medium text-slate-900">{task.attempts}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Prochaine exécution</dt>
            <dd className="font-medium text-slate-900">
              {task.nextRunAt ? fmtDateTime(task.nextRunAt) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Créé par</dt>
            <dd className="font-medium text-slate-900">
              {task.createdBy?.name ?? task.createdBy?.email ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Créée le</dt>
            <dd className="font-medium text-slate-900">{fmtDateTime(task.createdAt)}</dd>
          </div>
          {task.lastError && (
            <div className="col-span-2">
              <dt className="text-slate-500">Dernière erreur</dt>
              <dd className="font-medium text-red-600">{task.lastError}</dd>
            </div>
          )}
        </dl>
        {task.payload && (
          <div className="mt-4 border-t border-slate-200 pt-3">
            <h3 className="mb-1 text-sm font-medium text-slate-500">Payload</h3>
            <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700">
              {JSON.stringify(task.payload, null, 2)}
            </pre>
          </div>
        )}
      </Card>
    </>
  );
}
