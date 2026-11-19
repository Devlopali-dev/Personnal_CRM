import { requirePermission } from '@/lib/auth';
import { WebhookDeliveryForm } from '@/components/webhook-delivery-form';
import { PageHeader } from '@/components/ui';

export default async function NewWebhookDeliveryPage() {
  await requirePermission('automation.write');

  return (
    <>
      <PageHeader title="Simuler un envoi de webhook" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <WebhookDeliveryForm />
      </div>
    </>
  );
}
