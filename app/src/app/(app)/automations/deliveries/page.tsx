import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { DELIVERY_STATUS_LABELS } from '@/lib/delivery-status';

const fmtDateTime = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function WebhookDeliveriesPage() {
  await requirePermission('automation.read');

  const deliveries = await prisma.webhookDelivery.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
  });

  return (
    <>
      <PageHeader
        title="Tentatives de webhook"
        subtitle="Historique des livraisons sortantes (simulations incluses)"
        actions={
          <Link href="/automations/deliveries/new">
            <PrimaryButton>Simuler un envoi</PrimaryButton>
          </Link>
        }
      />

      <TableShell>
        <TableHead cols={['Date', 'Événement', 'URL cible', 'Statut', 'Tentatives', 'Erreur']} />
        <tbody className="divide-y divide-slate-200">
          {deliveries.map((d) => (
            <tr key={d.id} className="hover:bg-slate-50">
              <td className="p-3 text-slate-600">{fmtDateTime(d.createdAt)}</td>
              <td className="p-3 font-medium text-slate-900">{d.eventType}</td>
              <td className="p-3">
                <Link
                  href={`/automations/deliveries/${d.id}`}
                  className="text-blue-600 hover:underline"
                >
                  {d.targetUrl}
                </Link>
              </td>
              <td className="p-3">
                <Badge tone={DELIVERY_STATUS_LABELS[d.status]?.tone ?? 'slate'}>
                  {DELIVERY_STATUS_LABELS[d.status]?.label ?? d.status}
                </Badge>
              </td>
              <td className="p-3 text-slate-600">{d.attempts}</td>
              <td className="p-3 text-slate-600">
                {d.lastError ? (
                  <span className="line-clamp-1 max-w-[280px] text-red-600">{d.lastError}</span>
                ) : (
                  '—'
                )}
              </td>
            </tr>
          ))}
          {deliveries.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-slate-500">
                Aucune tentative de webhook.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
