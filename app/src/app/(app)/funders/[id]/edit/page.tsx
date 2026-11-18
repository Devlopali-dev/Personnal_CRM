import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { FunderForm } from '@/components/funder-form';
import { PageHeader } from '@/components/ui';

export default async function EditFunderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('billing.write');

  const { id } = await params;

  const funder = await prisma.fundingOrganization.findUnique({ where: { id } });

  if (!funder) notFound();

  return (
    <>
      <PageHeader title={`Modifier — ${funder.name}`} />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <FunderForm mode="edit" funder={funder} />
      </div>
    </>
  );
}
