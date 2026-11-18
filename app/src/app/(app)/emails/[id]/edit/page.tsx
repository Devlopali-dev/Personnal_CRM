import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { EmailTemplateForm } from '@/components/email-template-form';
import { PageHeader } from '@/components/ui';

export default async function EditEmailTemplatePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('email.write');

  const { id } = await params;
  const template = await prisma.emailTemplate.findUnique({ where: { id } });
  if (!template) notFound();

  return (
    <>
      <PageHeader title={`Modifier : ${template.name}`} />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <EmailTemplateForm mode="edit" template={template} />
      </div>
    </>
  );
}
