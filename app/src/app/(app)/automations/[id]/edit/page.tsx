import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { IntegrationForm } from '@/components/integration-form';
import { PageHeader } from '@/components/ui';

export default async function EditIntegrationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('automation.write');

  const { id } = await params;

  const integration = await prisma.externalIntegration.findUnique({
    where: { id },
    select: { id: true, name: true, provider: true, isEnabled: true, config: true },
  });

  if (!integration) notFound();

  return (
    <>
      <PageHeader title="Modifier l’intégration" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <IntegrationForm mode="edit" integration={integration} />
      </div>
    </>
  );
}
