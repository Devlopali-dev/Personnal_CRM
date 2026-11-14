import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const eventStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  RECEIVED: { label: 'Reçu', tone: 'blue' },
  PROCESSED: { label: '✓ Traité', tone: 'green' },
  FAILED: { label: '⚠ Échec', tone: 'red' },
  SKIPPED: { label: 'Ignoré', tone: 'slate' },
};

const fmtTime = (d: Date) =>
  d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });

export default async function AutomationsPage() {
  await requirePermission('automation.read');

  const [integrations, events] = await Promise.all([
    prisma.externalIntegration.findMany({ orderBy: { name: 'asc' } }),
    prisma.externalEvent.findMany({
      orderBy: { createdAt: 'desc' },
      take: 10,
      include: { integration: true },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Intégrations & Automatisations"
        actions={
          <Link href="/automations/new">
            <PrimaryButton>Nouvelle intégration</PrimaryButton>
          </Link>
        }
      />

      <TableShell>
        <TableHead cols={['Connecteur', 'Statut', 'Dernière sync', 'Config']} />
        <tbody className="divide-y divide-slate-200">
          {integrations.map((i) => (
            <tr key={i.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/automations/${i.id}`} className="text-blue-600 hover:underline">
                  {i.name}
                </Link>
              </td>
              <td className="p-3">
                <Badge tone={i.isEnabled ? 'green' : 'slate'}>
                  {i.isEnabled ? '● Actif' : '○ Inactif'}
                </Badge>
              </td>
              <td className="p-3 text-slate-600">
                {i.lastSyncAt ? fmtTime(i.lastSyncAt) : '—'}
              </td>
              <td className="p-3">
                <Link
                  href={`/automations/${i.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {i.isEnabled ? 'Gérer' : 'Activer'}
                </Link>
              </td>
            </tr>
          ))}
          {integrations.length === 0 && (
            <tr>
              <td colSpan={4} className="p-6 text-center text-slate-500">
                Aucune intégration.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>

      <h3 className="mb-2 mt-6 font-semibold text-slate-900">Événements récents</h3>
      <TableShell>
        <TableHead cols={['Heure', 'Type', 'Source', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {events.map((e) => (
            <tr key={e.id} className="hover:bg-slate-50">
              <td className="p-3 text-slate-600">{fmtTime(e.createdAt)}</td>
              <td className="p-3 text-slate-700">{e.type}</td>
              <td className="p-3 text-slate-600">{e.integration.name}</td>
              <td className="p-3">
                <Badge tone={eventStatusLabels[e.status]?.tone ?? 'slate'}>
                  {eventStatusLabels[e.status]?.label ?? e.status}
                </Badge>
              </td>
            </tr>
          ))}
          {events.length === 0 && (
            <tr>
              <td colSpan={4} className="p-6 text-center text-slate-500">
                Aucun événement récent.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
