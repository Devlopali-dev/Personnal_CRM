import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const invoiceStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  UNPAID: { label: 'Impayé', tone: 'red' },
  PARTIALLY_PAID: { label: 'Partiellement payé', tone: 'amber' },
  PAID: { label: 'Payé', tone: 'green' },
  LATE: { label: 'En retard', tone: 'red' },
  REFUNDED: { label: 'Remboursé', tone: 'slate' },
  CANCELLED: { label: 'Annulé', tone: 'slate' },
};

const eur = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export default async function BillingPage() {
  await requirePermission('billing.read');

  const invoices = await prisma.invoice.findMany({
    where: { status: { not: 'CANCELLED' } },
    orderBy: { issueDate: 'desc' },
    include: {
      student: true,
      payments: { select: { amountCents: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Facturation"
        actions={
          <Link href="/billing/new">
            <PrimaryButton>+ Nouvelle facture</PrimaryButton>
          </Link>
        }
      />
      <TableShell>
        <TableHead cols={['N°', 'Client', 'Émise', 'Échéance', 'Total', 'Payé', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {invoices.map((inv) => {
            const paid = inv.payments.reduce((s, p) => s + p.amountCents, 0);
            const st = invoiceStatusLabels[inv.status];
            return (
              <tr key={inv.id} className="hover:bg-slate-50">
                <td className="p-3">
                  <Link href={`/billing/${inv.id}`} className="font-medium text-blue-600 hover:underline">
                    {inv.number}
                  </Link>
                </td>
                <td className="p-3 text-slate-600">
                  {inv.student ? `${inv.student.lastName} ${inv.student.firstName}` : '—'}
                </td>
                <td className="p-3 text-slate-600">{inv.issueDate.toLocaleDateString('fr-FR')}</td>
                <td className="p-3 text-slate-600">{inv.dueDate.toLocaleDateString('fr-FR')}</td>
                <td className="p-3 font-medium text-slate-900">{eur(inv.totalCents)}</td>
                <td className="p-3 text-slate-600">{eur(paid)}</td>
                <td className="p-3">
                  <Badge tone={st.tone}>{st.label}</Badge>
                </td>
              </tr>
            );
          })}
          {invoices.length === 0 && (
            <tr>
              <td colSpan={7} className="p-6 text-center text-slate-500">
                Aucune facture.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
