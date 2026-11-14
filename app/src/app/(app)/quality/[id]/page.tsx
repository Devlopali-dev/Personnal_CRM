import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { deleteAction } from '@/app/actions/quality';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';

const categoryLabels: Record<string, string> = {
  DIFFICULTY: 'Difficulté',
  COMPLAINT: 'Réclamation',
  CORRECTIVE_ACTION: 'Corrective',
};

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  OPEN: { label: '☐ Ouvert', tone: 'slate' },
  IN_PROGRESS: { label: '🔄 En cours', tone: 'amber' },
  DONE: { label: '✓ Terminé', tone: 'green' },
  CANCELLED: { label: 'Annulé', tone: 'slate' },
};

const fmtDate = (d: Date | null | undefined) =>
  d ? d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric' }) : '—';

export default async function QualityActionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('quality.read');

  const { id } = await params;

  const action = await prisma.improvementAction.findUnique({ where: { id } });

  if (!action) notFound();

  return (
    <>
      <PageHeader
        title={action.title}
        actions={
          <>
            <Link href={`/quality/${action.id}/edit`}>
              <PrimaryButton>Modifier</PrimaryButton>
            </Link>
            <form action={deleteAction}>
              <input type="hidden" name="id" value={action.id} />
              <GhostButton>Supprimer</GhostButton>
            </form>
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Catégorie</dt>
            <dd className="font-medium text-slate-900">
              {categoryLabels[action.category] ?? action.category}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Statut</dt>
            <dd>
              <Badge tone={statusLabels[action.status]?.tone ?? 'slate'}>
                {statusLabels[action.status]?.label ?? action.status}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Échéance</dt>
            <dd className="font-medium text-slate-900">{fmtDate(action.dueDate)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Résolue le</dt>
            <dd className="font-medium text-slate-900">{fmtDate(action.resolvedAt)}</dd>
          </div>
          {action.linkedEntityType && (
            <div>
              <dt className="text-slate-500">Lié à</dt>
              <dd className="font-medium text-slate-900">
                {action.linkedEntityType}
                {action.linkedEntityId ? ` · ${action.linkedEntityId}` : ''}
              </dd>
            </div>
          )}
        </dl>
        {action.description && (
          <p className="mt-4 border-t border-slate-200 pt-3 text-sm text-slate-600">
            {action.description}
          </p>
        )}
        {action.evidenceNote && (
          <div className="mt-4 border-t border-slate-200 pt-3">
            <h3 className="mb-1 text-sm font-medium text-slate-500">Note de preuve</h3>
            <p className="text-sm text-slate-600">{action.evidenceNote}</p>
          </div>
        )}
      </Card>
    </>
  );
}
