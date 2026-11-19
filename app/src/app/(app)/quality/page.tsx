import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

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

export default async function QualityPage() {
  await requirePermission('quality.read');

  const actions = await prisma.improvementAction.findMany({
    orderBy: { createdAt: 'desc' },
  });

  return (
    <>
      <PageHeader
        title="Amélioration continue (Qualiopi)"
        actions={
          <Link href="/quality/new">
            <PrimaryButton>+ Nouvelle action</PrimaryButton>
          </Link>
        }
      />
      <TableShell>
        <TableHead cols={['Titre', 'Catégorie', 'Lié à', 'Échéance', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {actions.map((a) => (
            <tr key={a.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/quality/${a.id}`} className="text-blue-600 hover:underline">
                  {a.title}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{categoryLabels[a.category] ?? a.category}</td>
              <td className="p-3 text-slate-600">{a.linkedEntityId ?? '—'}</td>
              <td className="p-3 text-slate-600">
                {a.dueDate ? fmtDate(a.dueDate) : '—'}
              </td>
              <td className="p-3">
                <Badge tone={statusLabels[a.status]?.tone ?? 'slate'}>
                  {statusLabels[a.status]?.label ?? a.status}
                </Badge>
              </td>
            </tr>
          ))}
          {actions.length === 0 && (
            <tr>
              <td colSpan={5} className="p-6 text-center text-slate-500">
                Aucune action d&apos;amélioration.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
