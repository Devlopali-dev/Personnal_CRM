import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { InvoiceForm } from '@/components/invoice-form';
import { PageHeader } from '@/components/ui';

export default async function NewInvoicePage() {
  await requirePermission('billing.write');

  const [students, enrollments] = await Promise.all([
    prisma.student.findMany({
      where: { isArchived: false },
      orderBy: { lastName: 'asc' },
      select: { id: true, lastName: true, firstName: true },
    }),
    prisma.enrollment.findMany({
      where: { adminStatus: { not: 'CANCELLED' } },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        student: { select: { lastName: true, firstName: true } },
        training: { select: { name: true } },
      },
    }),
  ]);

  return (
    <>
      <PageHeader title="Nouvelle facture" />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <InvoiceForm mode="create" students={students} enrollments={enrollments} />
      </div>
    </>
  );
}
