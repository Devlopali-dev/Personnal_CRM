import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { toggleIntegration, deleteIntegration } from '@/app/actions/automations';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';

const eventStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  RECEIVED: { label: 'Reçu', tone: 'blue' },
  PROCESSED: { label: '✓ Traité', tone: 'green' },
  FAILED: { label: '⚠ Échec', tone: 'red' },
  SKIPPED: { label: 'Ignoré', tone: 'slate' },
};

const fmtDateTime = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function IntegrationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('automation.read');

  const { id } = await params;

  const integration = await prisma.externalIntegration.findUnique({
    where: { id },
    include: {
      events: {
        orderBy: { createdAt: 'desc' },
        take: 10,
      },
    },
  });

  if (!integration) notFound();

  return (
    <>
      <PageHeader
        title={integration.name}
        actions={
          <>
            <Link href={`/automations/${integration.id}/edit`}>
              <PrimaryButton>Modifier</PrimaryButton>
            </Link>
            <form action={toggleIntegration}>
              <input type="hidden" name="id" value={integration.id} />
              <GhostButton>
                {integration.isEnabled ? 'Désactiver' : 'Activer'}
              </GhostButton>
            </form>
            <form action={deleteIntegration}>
              <input type="hidden" name="id" value={integration.id} />
              <GhostButton>Supprimer</GhostButton>
            </form>
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Connecteur</dt>
            <dd className="font-medium text-slate-900">{integration.provider}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Statut</dt>
            <dd>
              <Badge tone={integration.isEnabled ? 'green' : 'slate'}>
                {integration.isEnabled ? '● Actif' : '○ Inactif'}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Dernière synchronisation</dt>
            <dd className="font-medium text-slate-900">
              {integration.lastSyncAt ? fmtDateTime(integration.lastSyncAt) : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Créée le</dt>
            <dd className="font-medium text-slate-900">{fmtDateTime(integration.createdAt)}</dd>
          </div>
        </dl>
        {integration.config && (
          <div className="mt-4 border-t border-slate-200 pt-3">
            <h3 className="mb-1 text-sm font-medium text-slate-500">Configuration</h3>
            <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700">
              {JSON.stringify(integration.config, null, 2)}
            </pre>
          </div>
        )}
      </Card>

      <h3 className="mb-2 mt-6 font-semibold text-slate-900">Événements récents</h3>
      <Card className="p-0">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-slate-500">
            <tr>
              <th className="p-3">Heure</th>
              <th className="p-3">Type</th>
              <th className="p-3">Statut</th>
              <th className="p-3">Tentatives</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {integration.events.map((ev) => (
              <tr key={ev.id} className="hover:bg-slate-50">
                <td className="p-3 text-slate-600">{fmtDateTime(ev.createdAt)}</td>
                <td className="p-3 text-slate-700">{ev.type}</td>
                <td className="p-3">
                  <Badge tone={eventStatusLabels[ev.status]?.tone ?? 'slate'}>
                    {eventStatusLabels[ev.status]?.label ?? ev.status}
                  </Badge>
                </td>
                <td className="p-3 text-slate-600">{ev.attempts}</td>
              </tr>
            ))}
            {integration.events.length === 0 && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-slate-500">
                  Aucun événement pour cette intégration.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </>
  );
}
