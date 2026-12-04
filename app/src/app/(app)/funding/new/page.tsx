import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { FundingApplicationForm } from '@/components/funding-application-form';
import { PageHeader } from '@/components/ui';

export default async function NewFundingApplicationPage() {
  await requirePermission('billing.write');

  const [enrollments, organizations] = await Promise.all([
    prisma.enrollment.findMany({
      where: { adminStatus: { not: 'CANCELLED' } },
      orderBy: { createdAt: 'desc' },
      take: 200,
      select: {
        id: true,
        student: { select: { lastName: true, firstName: true } },
        training: { select: { name: true } },
      },
    }),
    prisma.fundingOrganization.findMany({
      where: { isArchived: false },
      orderBy: { name: 'asc' },
      take: 200,
      select: { id: true, name: true, type: true },
    }),
  ]);

  return (
    <>
      <PageHeader title="Nouveau dossier de financement" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <FundingApplicationForm mode="create" enrollments={enrollments} organizations={organizations} />
      </div>
    </>
  );
}
