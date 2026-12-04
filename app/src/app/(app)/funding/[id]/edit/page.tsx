import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { FundingApplicationForm } from '@/components/funding-application-form';
import { PageHeader } from '@/components/ui';

export default async function EditFundingApplicationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('billing.write');

  const { id } = await params;

  const [application, enrollments] = await Promise.all([
    prisma.fundingApplication.findUnique({
      where: { id },
      select: {
        id: true,
        enrollmentId: true,
        fundingOrganizationId: true,
        type: true,
        dossierReference: true,
        amountRequestedCents: true,
        amountAcceptedCents: true,
        requestDate: true,
        acceptanceDate: true,
        invoiceDate: true,
        invoiceNumber: true,
        amountReceivedCents: true,
        receivedDate: true,
        status: true,
        comments: true,
      },
    }),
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
  ]);

  if (!application) notFound();

  const organizations = await prisma.fundingOrganization.findMany({
    where: {
      OR: [
        { isArchived: false },
        { id: application.fundingOrganizationId ?? '' },
      ],
    },
    orderBy: { name: 'asc' },
    take: 200,
    select: { id: true, name: true, type: true },
  });

  return (
    <>
      <PageHeader
        title={`Modifier — ${application.dossierReference ?? 'Dossier de financement'}`}
      />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <FundingApplicationForm
          mode="edit"
          application={application}
          enrollments={enrollments}
          organizations={organizations}
        />
      </div>
    </>
  );
}
