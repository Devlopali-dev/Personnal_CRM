import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, GhostButton, PageHeader, Pagination, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';
import { ThriveCartSyncButton } from '@/components/thrivecart-sync-button';

const PAGE_SIZE = 25;

const orderStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PAID: { label: 'Payé', tone: 'green' },
  PARTIALLY_REFUNDED: { label: 'Partiellement remboursé', tone: 'amber' },
  REFUNDED: { label: 'Remboursé', tone: 'slate' },
  PENDING: { label: 'En attente', tone: 'amber' },
  FAILED: { label: 'Échoué', tone: 'red' },
  CANCELLED: { label: 'Annulé', tone: 'slate' },
};

const eur = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export default async function OrdersPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePermission('billing.read');

  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, Number(pageParam) || 1);

  const [total, paidAgg, refundAgg, pendingAgg, orders, integration] = await Promise.all([
    prisma.order.count(),
    prisma.payment.aggregate({ _sum: { amountCents: true } }),
    prisma.refund.aggregate({ _sum: { amountCents: true } }),
    prisma.order.aggregate({
      where: { status: { in: ['PENDING', 'FAILED'] } },
      _sum: { amountCents: true },
    }),
    prisma.order.findMany({
      orderBy: { orderedAt: 'desc' },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        student: { select: { id: true, firstName: true, lastName: true, email: true } },
      },
    }),
    prisma.externalIntegration.findFirst({ where: { provider: 'thrivecart' } }),
  ]);

  const totalPaid = paidAgg._sum.amountCents ?? 0;
  const totalRefunded = refundAgg._sum.amountCents ?? 0;
  const pendingTotal = pendingAgg._sum.amountCents ?? 0;

  const kpis = [
    { label: 'Encaissé', value: eur(totalPaid), tone: 'text-green-600' },
    { label: 'Remboursé', value: eur(totalRefunded), tone: 'text-slate-600' },
    { label: 'En attente', value: eur(pendingTotal), tone: 'text-amber-600' },
    { label: 'Commandes', value: String(total), tone: 'text-slate-900' },
  ];

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Commandes"
        subtitle={
          integration?.lastSyncAt
            ? `Dernière synchronisation ThriveCart : ${fmtDate(integration.lastSyncAt)}`
            : 'Commandes synchronisées depuis ThriveCart.'
        }
        actions={
          <>
            <ThriveCartSyncButton />
            <Link href="/documents">
              <GhostButton>Documents</GhostButton>
            </Link>
          </>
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
        <TableHead cols={['Réf', 'Produit', 'Client', 'Date', 'Montant', 'Statut', 'Rapprochement']} />
        <tbody className="divide-y divide-slate-200">
          {orders.map((o) => {
            const st = orderStatusLabels[o.status];
            return (
              <tr key={o.id} className="hover:bg-slate-50">
                <td className="p-3">
                  <Link
                    href={`/billing/orders/${o.id}`}
                    className="font-medium text-blue-600 hover:underline"
                  >
                    {o.externalId}
                  </Link>
                </td>
                <td className="p-3 text-slate-600">{o.productName ?? '—'}</td>
                <td className="p-3 text-slate-600">
                  {o.student
                    ? `${o.student.lastName} ${o.student.firstName}`
                    : o.email
                      ? o.email
                      : '—'}
                </td>
                <td className="p-3 text-slate-600">{fmtDate(o.orderedAt ?? o.createdAt)}</td>
                <td className="p-3 font-medium text-slate-900">{eur(o.amountCents)}</td>
                <td className="p-3">
                  <Badge tone={st.tone}>{st.label}</Badge>
                </td>
                <td className="p-3">
                  {o.student ? (
                    <Badge tone="green">Rapproché</Badge>
                  ) : (
                    <Badge tone="amber">Non rapproché</Badge>
                  )}
                </td>
              </tr>
            );
          })}
          {orders.length === 0 && (
            <tr>
              <td colSpan={7} className="p-6 text-center text-slate-500">
                Aucune commande. Utilisez la synchronisation manuelle pour importer vos ventes
                ThriveCart.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        basePath="/billing/orders"
        noun={total > 1 ? 'commandes' : 'commande'}
      />
    </>
  );
}
