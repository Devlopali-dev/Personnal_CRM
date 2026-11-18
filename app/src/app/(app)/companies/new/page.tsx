import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { Card, PageHeader } from '@/components/ui';
import { CompanyForm } from '@/components/company-form';

export default async function NewCompanyPage() {
  await requirePermission('company.write');

  return (
    <>
      <Link href="/companies" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader title="Nouvelle entreprise" />
      <Card className="max-w-2xl p-6">
        <CompanyForm mode="create" />
      </Card>
    </>
  );
}
