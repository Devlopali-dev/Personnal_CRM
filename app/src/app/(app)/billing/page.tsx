import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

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

  const totalBilled = invoices.reduce((s, inv) => s + inv.totalCents, 0);
  const totalPaid = invoices.reduce(
    (s, inv) => s + inv.payments.reduce((a, p) => a + p.amountCents, 0),
    0,
  );
  const totalOutstanding = invoices.reduce(
    (s, inv) =>
      s + (inv.status === 'PAID' || inv.status === 'REFUNDED' ? 0 : Math.max(0, inv.totalCents - inv.payments.reduce((a, p) => a + p.amountCents, 0))),
    0,
  );
  const lateInvoices = invoices.filter((inv) => inv.status === 'LATE' || inv.status === 'UNPAID');
  const lateTotal = lateInvoices.reduce(
    (s, inv) => s + Math.max(0, inv.totalCents - inv.payments.reduce((a, p) => a + p.amountCents, 0)),
    0,
  );

  const kpis = [
    { label: 'Facturé', value: eur(totalBilled), tone: 'text-slate-900' },
    { label: 'Encaissé', value: eur(totalPaid), tone: 'text-green-600' },
    { label: 'En attente', value: eur(totalOutstanding), tone: 'text-amber-600' },
    { label: 'En retard', value: eur(lateTotal), tone: 'text-red-600' },
  ];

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

      <div className="mb-6 grid grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-4">
            <div className="text-xs text-slate-500">{kpi.label}</div>
            <div className={`text-2xl font-bold ${kpi.tone}`}>{kpi.value}</div>
          </Card>
        ))}
      </div>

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
                <td className="p-3 text-slate-600">{fmtDate(inv.issueDate)}</td>
                <td className="p-3 text-slate-600">{fmtDate(inv.dueDate)}</td>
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
