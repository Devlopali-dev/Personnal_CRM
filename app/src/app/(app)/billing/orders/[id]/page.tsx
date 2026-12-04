import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, PageHeader, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';
import { OrderStudentLink } from '@/components/order-student-link';
import { OrderStudentCreate } from '@/components/order-student-create';
import { ImportInvoiceForm } from '@/components/import-invoice-form';

const orderStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PAID: { label: 'Payé', tone: 'green' },
  PARTIALLY_REFUNDED: { label: 'Partiellement remboursé', tone: 'amber' },
  REFUNDED: { label: 'Remboursé', tone: 'slate' },
  PENDING: { label: 'En attente', tone: 'amber' },
  FAILED: { label: 'Échoué', tone: 'red' },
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

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('billing.read');

  const { id } = await params;

  const order = await prisma.order.findUnique({
    where: { id },
    include: {
      payments: { orderBy: { paymentDate: 'asc' } },
      refunds: { orderBy: { refundedAt: 'asc' } },
      student: { select: { id: true, firstName: true, lastName: true, email: true } },
      documents: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!order) notFound();

  const status = orderStatusLabels[order.status];
  const paid = order.payments.reduce((s, p) => s + p.amountCents, 0);
  const refunded = order.refunds.reduce((s, r) => s + r.amountCents, 0);

  return (
    <>
      <Link href="/billing/orders" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour aux commandes
      </Link>
      <PageHeader
        title={`Commande ${order.externalId}`}
        subtitle={
          <>
            {order.productName ?? 'Produit inconnu'} · {eur(order.amountCents)}
            {' · '}
            <Badge tone={status.tone}>{status.label}</Badge>
          </>
        }
      />

      <div className="grid grid-cols-2 gap-6">
        <Card className="p-5 text-sm">
          <h3 className="mb-3 font-semibold text-slate-900">Commande</h3>
          <table className="w-full">
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="py-1.5 text-slate-500">Référence externe</td>
                <td className="py-1.5 font-medium text-slate-900">{order.externalId}</td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-500">Produit</td>
                <td className="py-1.5">{order.productName ?? '—'}</td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-500">Montant</td>
                <td className="py-1.5">{eur(order.amountCents)}</td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-500">Devise</td>
                <td className="py-1.5">{order.currency}</td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-500">Payeur</td>
                <td className="py-1.5">
                  {order.email ? `${order.firstName ?? ''} ${order.lastName ?? ''} ${order.email}`.trim() : '—'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-500">Date</td>
                <td className="py-1.5">{fmtDate(order.orderedAt ?? order.createdAt)}</td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-500">Processeur</td>
                <td className="py-1.5">{order.processor ?? '—'}</td>
              </tr>
              <tr>
                <td className="py-1.5 text-slate-500">Référence</td>
                <td className="py-1.5">{order.reference ?? '—'}</td>
              </tr>
            </tbody>
          </table>
        </Card>

        <Card className="p-5 text-sm">
          <h3 className="mb-3 font-semibold text-slate-900">Rapprochement étudiant</h3>
          {order.student ? (
            <div>
              <Badge tone="green">Rapproché</Badge>
              <p className="mt-2">
                <Link
                  href={`/students/${order.student.id}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {order.student.lastName} {order.student.firstName}
                </Link>
                <span className="ml-2 text-slate-500">{order.student.email}</span>
              </p>
            </div>
          ) : (
            <div>
              <p className="mb-3 text-slate-500">
                Aucun étudiant rattaché. Recherchez un étudiant pour associer cette commande.
              </p>
              <OrderStudentLink orderId={order.id} />
              <div className="mt-4">
                <OrderStudentCreate
                  orderId={order.id}
                  firstName={order.firstName}
                  lastName={order.lastName}
                  email={order.email}
                />
              </div>
            </div>
          )}
        </Card>
      </div>

      <Card className="mt-6 p-5 text-sm">
        <h3 className="mb-3 font-semibold text-slate-900">Facture importée</h3>
        {order.documents.length > 0 ? (
          <ul className="space-y-2">
            {order.documents.map((d) => (
              <li key={d.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                <div>
                  <Link
                    href={`/api/documents/${d.id}/download`}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {d.fileName}
                  </Link>
                  <span className="ml-2 text-slate-500">{fmtDate(d.createdAt)}</span>
                </div>
                <Link
                  href={`/api/documents/${d.id}/download`}
                  className="text-blue-600 hover:underline"
                >
                  Télécharger
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mb-3 text-slate-500">
            Aucune facture importée pour cette commande. Importez le PDF reçu du client.
          </p>
        )}
        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <ImportInvoiceForm orderId={order.id} />
        </div>
      </Card>

      <div className="mt-6 grid grid-cols-2 gap-6">
        <TableShell>
          <TableHead cols={['Paiements', 'Montant', 'Mode', 'Date']} />
          <tbody className="divide-y divide-slate-200 text-slate-700">
            {order.payments.map((p) => (
              <tr key={p.id}>
                <td className="p-3">{p.reference ?? '—'}</td>
                <td className="p-3 font-medium text-slate-900">{eur(p.amountCents)}</td>
                <td className="p-3">{methodLabels[p.method] ?? p.method}</td>
                <td className="p-3">{fmtDate(p.paymentDate)}</td>
              </tr>
            ))}
            {order.payments.length === 0 && (
              <tr>
                <td colSpan={4} className="p-6 text-center text-slate-500">
                  Aucun paiement.
                </td>
              </tr>
            )}
            <tr className="font-semibold text-slate-900">
              <td className="p-3" colSpan={3}>
                TOTAL PAYÉ
              </td>
              <td className="p-3">{eur(paid)}</td>
            </tr>
          </tbody>
        </TableShell>

        <TableShell>
          <TableHead cols={['Remboursements', 'Montant', 'Date']} />
          <tbody className="divide-y divide-slate-200 text-slate-700">
            {order.refunds.map((r) => (
              <tr key={r.id}>
                <td className="p-3">{r.reason ?? r.externalId ?? '—'}</td>
                <td className="p-3 font-medium text-slate-900">{eur(r.amountCents)}</td>
                <td className="p-3">{fmtDate(r.refundedAt)}</td>
              </tr>
            ))}
            {order.refunds.length === 0 && (
              <tr>
                <td colSpan={3} className="p-6 text-center text-slate-500">
                  Aucun remboursement.
                </td>
              </tr>
            )}
            <tr className="font-semibold text-slate-900">
              <td className="p-3" colSpan={2}>
                TOTAL REMBOURSÉ
              </td>
              <td className="p-3">{eur(refunded)}</td>
            </tr>
          </tbody>
        </TableShell>
      </div>
    </>
  );
}
