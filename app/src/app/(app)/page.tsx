import { prisma } from '@/lib/db';
import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { Badge, Card } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

async function getDashboardData() {
  const [studentCount, trainingCount, sessionCount, openSessionCount, unpaidInvoices] =
    await Promise.all([
      prisma.student.count(),
      prisma.training.count({ where: { isArchived: false } }),
      prisma.trainingSession.count(),
      prisma.trainingSession.count({ where: { status: 'OPEN' } }),
      prisma.invoice.count({
        where: { status: { in: ['UNPAID', 'PARTIALLY_PAID', 'LATE'] } },
      }),
    ]);
  return { studentCount, trainingCount, sessionCount, openSessionCount, unpaidInvoices };
}

const statusLabels: Record<string, string> = {
  PREPARATION: 'Préparation',
  OPEN: 'Ouverte',
  FULL: 'Complète',
  IN_PROGRESS: 'En cours',
  COMPLETED: 'Terminée',
  CANCELLED: 'Annulée',
};

export default async function DashboardPage() {
  const session = await getSession();
  if (!session.isLoggedIn) redirect('/login');

  const data = await getDashboardData();

  const upcomingSessions = await prisma.trainingSession.findMany({
    where: { startDate: { gte: new Date() }, status: { not: 'CANCELLED' } },
    orderBy: { startDate: 'asc' },
    take: 5,
    include: { training: true },
  });

  const kpis = [
    { label: 'Étudiants', value: data.studentCount.toLocaleString('fr-FR'), sub: '▲ +3,2%', subTone: 'green' },
    { label: 'Formations', value: data.trainingCount, sub: `${data.trainingCount} actives`, subTone: 'slate' },
    { label: 'Sessions', value: data.sessionCount, sub: `${data.openSessionCount} ouvertes`, subTone: 'slate' },
  ];

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold text-slate-900">Tableau de bord</h1>

      <div className="mb-6 grid grid-cols-3 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-4">
            <div className="text-xs text-slate-500">{kpi.label}</div>
            <div className="text-2xl font-bold text-slate-900">{kpi.value}</div>
            <div className="text-xs text-slate-500">{kpi.sub}</div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        <Card className="p-4">
          <h3 className="mb-3 font-semibold text-slate-900">Actions à effectuer</h3>
          <ul className="space-y-2 text-sm text-slate-700">
            <li>3 dossiers incomplets</li>
            <li>{data.unpaidInvoices} factures impayées</li>
            <li>2 questionnaires à envoyer</li>
            <li>1 document à signer</li>
          </ul>
          <button className="mt-3 text-sm text-blue-600 hover:underline">Tout voir →</button>
        </Card>

        <Card className="p-4">
          <h3 className="mb-3 font-semibold text-slate-900">Financements</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-700">OPCO acceptés</span>
              <span className="font-semibold">12 · €38 000</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-700">OPCO en attente</span>
              <span className="font-semibold">7 · €21 000</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-700">CPF en cours</span>
              <span className="font-semibold">3 · €9 000</span>
            </div>
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="mb-3 font-semibold text-slate-900">Sessions à venir</h3>
          <div className="space-y-2 text-sm">
            {upcomingSessions.length === 0 ? (
              <p className="text-slate-500">Aucune session programmée.</p>
            ) : (
              upcomingSessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between">
                  <span className="text-slate-700">
                    {s.training.name}
                    <span className="ml-1 text-slate-400">
                      · {fmtDate(s.startDate)}
                    </span>
                  </span>
                  <Badge tone={s.status === 'OPEN' ? 'green' : 'blue'}>
                    {statusLabels[s.status] ?? s.status}
                  </Badge>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
