import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { InvoiceForm } from '@/components/invoice-form';
import { PageHeader } from '@/components/ui';

export default async function EditInvoicePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('billing.write');

  const { id } = await params;

  const [invoice, students, enrollments] = await Promise.all([
    prisma.invoice.findUnique({
      where: { id },
      include: { lines: true },
    }),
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

  if (!invoice) notFound();

  return (
    <>
      <PageHeader title={`Modifier ${invoice.number}`} />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <InvoiceForm
          mode="edit"
          invoice={invoice}
          students={students}
          enrollments={enrollments}
        />
      </div>
    </>
  );
}
