import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Card, PageHeader } from '@/components/ui';
import { CompanyForm } from '@/components/company-form';

export default async function EditCompanyPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('company.write');
  const { id } = await params;
  const company = await prisma.company.findUnique({ where: { id } });

  if (!company) notFound();

  return (
    <>
      <Link href={`/companies/${company.id}`} className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader title={`Modifier — ${company.name}`} />
      <Card className="max-w-2xl p-6">
        <CompanyForm mode="edit" company={company} />
      </Card>
    </>
  );
}
