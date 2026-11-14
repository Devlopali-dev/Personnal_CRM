import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { QualityActionForm } from '@/components/quality-action-form';
import { PageHeader } from '@/components/ui';

export default async function EditQualityActionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('quality.write');

  const { id } = await params;

  const action = await prisma.improvementAction.findUnique({ where: { id } });

  if (!action) notFound();

  return (
    <>
      <PageHeader title="Modifier l’action d’amélioration" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <QualityActionForm mode="edit" action={action} />
      </div>
    </>
  );
}
