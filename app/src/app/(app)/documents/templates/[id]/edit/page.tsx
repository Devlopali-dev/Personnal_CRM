import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { TemplateForm } from '@/components/template-form';
import { PageHeader } from '@/components/ui';

export default async function EditTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('document.write');

  const { id } = await params;

  const template = await prisma.documentTemplate.findUnique({ where: { id } });

  if (!template) notFound();

  return (
    <>
      <PageHeader title={`Modifier ${template.name}`} />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <TemplateForm
          mode="edit"
          template={{
            id: template.id,
            name: template.name,
            type: template.type,
            body: template.body,
            variables: template.variables,
          }}
        />
      </div>
    </>
  );
}
