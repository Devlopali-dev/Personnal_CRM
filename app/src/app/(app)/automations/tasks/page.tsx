import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { TASK_STATUS_LABELS } from '@/lib/task-status';

const fmtDateTime = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function TasksPage() {
  await requirePermission('automation.read');

  const tasks = await prisma.task.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return (
    <>
      <PageHeader
        title="File de tâches"
        subtitle="Tâches asynchrones planifiées (simulations incluses)"
        actions={
          <Link href="/automations/tasks/new">
            <PrimaryButton>Créer une tâche</PrimaryButton>
          </Link>
        }
      />

      <TableShell>
        <TableHead cols={['Date', 'Type', 'Statut', 'Tentatives', 'Prochaine exécution', 'Erreur']} />
        <tbody className="divide-y divide-slate-200">
          {tasks.map((t) => (
            <tr key={t.id} className="hover:bg-slate-50">
              <td className="p-3 text-slate-600">{fmtDateTime(t.createdAt)}</td>
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/automations/tasks/${t.id}`} className="text-blue-600 hover:underline">
                  {t.type}
                </Link>
              </td>
              <td className="p-3">
                <Badge tone={TASK_STATUS_LABELS[t.status]?.tone ?? 'slate'}>
                  {TASK_STATUS_LABELS[t.status]?.label ?? t.status}
                </Badge>
              </td>
              <td className="p-3 text-slate-600">{t.attempts}</td>
              <td className="p-3 text-slate-600">
                {t.nextRunAt ? fmtDateTime(t.nextRunAt) : '—'}
              </td>
              <td className="p-3 text-slate-600">
                {t.lastError ? (
                  <span className="line-clamp-1 max-w-[280px] text-red-600">{t.lastError}</span>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
          {tasks.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-slate-500">
                Aucune tâche.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
