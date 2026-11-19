import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { retryWebhookDelivery, deleteWebhookDelivery } from '@/app/actions/webhook-deliveries';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';
import { DELIVERY_STATUS_LABELS } from '@/lib/delivery-status';

const fmtDateTime = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function WebhookDeliveryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('automation.read');

  const { id } = await params;

  const delivery = await prisma.webhookDelivery.findUnique({ where: { id } });
  if (!delivery) notFound();

  const retryable = delivery.status === 'FAILED' || delivery.status === 'GIVEN_UP';

  return (
    <>
      <PageHeader
        title={`Webhook ${delivery.eventType}`}
        actions={
          <>
            {retryable && (
              <form action={retryWebhookDelivery}>
                <input type="hidden" name="id" value={delivery.id} />
                <PrimaryButton>Réessayer</PrimaryButton>
              </form>
            )}
            <form action={deleteWebhookDelivery}>
              <input type="hidden" name="id" value={delivery.id} />
              <GhostButton>Supprimer</GhostButton>
            </form>
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Type d’événement</dt>
            <dd className="font-medium text-slate-900">{delivery.eventType}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Statut</dt>
            <dd>
              <Badge tone={DELIVERY_STATUS_LABELS[delivery.status]?.tone ?? 'slate'}>
                {DELIVERY_STATUS_LABELS[delivery.status]?.label ?? delivery.status}
              </Badge>
            </dd>
          </div>
          <div className="col-span-2">
            <dt className="text-slate-500">URL cible</dt>
            <dd className="break-all font-medium text-slate-900">{delivery.targetUrl}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Tentatives</dt>
            <dd className="font-medium text-slate-900">{delivery.attempts}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Livré le</dt>
            <dd className="font-medium text-slate-900">
              {delivery.deliveredAt ? fmtDateTime(delivery.deliveredAt) : '—'}
            </dd>
          </div>
          {delivery.lastError && (
            <div className="col-span-2">
              <dt className="text-slate-500">Dernière erreur</dt>
              <dd className="font-medium text-red-600">{delivery.lastError}</dd>
            </div>
          )}
        </dl>
        {delivery.payload && (
          <div className="mt-4 border-t border-slate-200 pt-3">
            <h3 className="mb-1 text-sm font-medium text-slate-500">Payload</h3>
            <pre className="overflow-x-auto rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700">
              {JSON.stringify(delivery.payload, null, 2)}
            </pre>
          </div>
        )}
      </Card>
    </>
  );
}
