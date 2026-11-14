import { prisma } from '@/lib/db';
import { Badge, Card, PrimaryButton } from '@/components/ui';

const invoiceStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  UNPAID: { label: 'Impayé', tone: 'red' },
  PARTIALLY_PAID: { label: 'Partiellement payé', tone: 'amber' },
  PAID: { label: 'Payé', tone: 'green' },
  LATE: { label: 'En retard', tone: 'red' },
  REFUNDED: { label: 'Remboursé', tone: 'slate' },
  CANCELLED: { label: 'Annulé', tone: 'slate' },
};

const methodLabels: Record<string, string> = {
  BANK_TRANSFER: 'Virement',
  CARD: 'Carte',
  CHECK: 'Chèque',
  CASH: 'Espèces',
  OTHER: 'Autre',
};

const eur = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export default async function BillingPage() {
  const invoice = await prisma.invoice.findFirst({
    orderBy: { issueDate: 'desc' },
    include: {
      lines: true,
      payments: true,
      student: true,
    },
  });

  if (!invoice) {
    return (
      <>
        <h1 className="mb-4 text-2xl font-bold text-slate-900">Facturation</h1>
        <Card className="p-6 text-sm text-slate-500">Aucune facture.</Card>
      </>
    );
  }

  const status = invoiceStatusLabels[invoice.status];
  const paid = invoice.payments.reduce((sum, p) => sum + p.amountCents, 0);
  const remaining = invoice.totalCents - paid;

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold text-slate-900">
        Facture {invoice.number}
      </h1>
      <div className="grid grid-cols-2 gap-6">
        <Card className="p-5">
          <div className="mb-2 text-sm text-slate-500">
            Émetteur : (organisme) · Client :{' '}
            {invoice.student
              ? `${invoice.student.firstName} ${invoice.student.lastName}`
              : '—'}
          </div>
          <div className="mb-3 text-sm text-slate-600">
            Émise : {invoice.issueDate.toLocaleDateString('fr-FR')} · Échéance :{' '}
            {invoice.dueDate.toLocaleDateString('fr-FR')} ·{' '}
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <table className="w-full text-sm">
            <thead className="border-b text-left text-slate-500">
              <tr>
                <th className="py-1 font-medium">Description</th>
                <th className="font-medium">Qté</th>
                <th className="font-medium">PU</th>
                <th className="font-medium">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {invoice.lines.map((l) => (
                <tr key={l.id}>
                  <td className="py-1">{l.description}</td>
                  <td>{l.quantity}</td>
                  <td>{eur(l.unitPriceCents)}</td>
                  <td>{eur(l.totalCents)}</td>
                </tr>
              ))}
              <tr className="font-semibold text-slate-900">
                <td className="py-1" colSpan={3}>
                  TOTAL
                </td>
                <td>{eur(invoice.totalCents)}</td>
              </tr>
            </tbody>
          </table>
        </Card>

        <Card className="p-5">
          <h3 className="mb-3 font-semibold text-slate-900">Paiements</h3>
          <table className="w-full text-sm">
            <thead className="border-b text-left text-slate-500">
              <tr>
                <th className="py-1 font-medium">Date</th>
                <th className="font-medium">Montant</th>
                <th className="font-medium">Mode</th>
                <th className="font-medium">Réf</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {invoice.payments.map((p) => (
                <tr key={p.id}>
                  <td className="py-1">{p.paymentDate.toLocaleDateString('fr-FR')}</td>
                  <td>{eur(p.amountCents)}</td>
                  <td>{methodLabels[p.method] ?? p.method}</td>
                  <td>{p.reference ?? '—'}</td>
                </tr>
              ))}
              {invoice.payments.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-2 text-slate-500">
                    Aucun paiement enregistré.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
          <div className="mt-4 flex items-center justify-between">
            <PrimaryButton>Enregistrer un paiement</PrimaryButton>
            <span className="font-semibold text-slate-900">Reste : {eur(remaining)}</span>
          </div>
        </Card>
      </div>
    </>
  );
}
