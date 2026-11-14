import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { cancelInvoice, uncancelInvoice } from '@/app/actions/billing';
import { RecordPaymentForm } from '@/components/record-payment-form';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';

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
  THRIVECART: 'ThriveCart',
  CPF: 'CPF',
  CHECK: 'Chèque',
  OTHER: 'Autre',
};

const eur = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('billing.read');

  const { id } = await params;

  const invoice = await prisma.invoice.findUnique({
    where: { id },
    include: {
      lines: { orderBy: { id: 'asc' } },
      payments: { orderBy: { paymentDate: 'asc' } },
      student: true,
    },
  });

  if (!invoice) notFound();

  const status = invoiceStatusLabels[invoice.status];
  const isCancelled = invoice.status === 'CANCELLED';
  const paid = invoice.payments.reduce((s, p) => s + p.amountCents, 0);
  const remaining = invoice.totalCents - paid;

  return (
    <>
      <PageHeader
        title={`Facture ${invoice.number}`}
        actions={
          <>
            {!isCancelled && (
              <Link href={`/billing/${invoice.id}/edit`}>
                <PrimaryButton>Modifier</PrimaryButton>
              </Link>
            )}
            {isCancelled ? (
              <form action={uncancelInvoice}>
                <input type="hidden" name="id" value={invoice.id} />
                <GhostButton>Réactiver</GhostButton>
              </form>
            ) : (
              <form action={cancelInvoice}>
                <input type="hidden" name="id" value={invoice.id} />
                <GhostButton>Annuler la facture</GhostButton>
              </form>
            )}
          </>
        }
      />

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
            {invoice.dueDate.toLocaleDateString('fr-FR')} · <Badge tone={status.tone}>{status.label}</Badge>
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
          <div className="mt-4 border-t pt-4">
            {!isCancelled ? (
              <>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-semibold text-slate-900">Enregistrer un paiement</span>
                  <span className="font-semibold text-slate-900">Reste : {eur(remaining)}</span>
                </div>
                <RecordPaymentForm invoiceId={invoice.id} remainingCents={remaining} />
              </>
            ) : (
              <p className="text-sm text-slate-500">Facture annulée — aucun paiement possible.</p>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
