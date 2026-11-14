import { prisma } from '@/lib/db';
import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import { Users, GraduationCap, CalendarDays, FileText, CircleDollarSign } from 'lucide-react';

async function getDashboardData() {
  const [students, trainings, upcomingDates, pendingInvoices, activeEnrollments] =
    await Promise.all([
      prisma.student.count(),
      prisma.training.count({ where: { isArchived: false } }),
      prisma.sessionDate.count({ where: { startAt: { gte: new Date() } } }),
      prisma.invoice.count({
        where: { status: { in: ['UNPAID', 'PARTIALLY_PAID', 'LATE'] } },
      }),
      prisma.enrollment.count({
        where: { adminStatus: { in: ['VALIDATED', 'IN_PROGRESS'] } },
      }),
    ]);
  return { students, trainings, upcomingDates, pendingInvoices, activeEnrollments };
}

export default async function DashboardPage() {
  const session = await getSession();
  if (!session.isLoggedIn) redirect('/login');

  const data = await getDashboardData();

  const recentSessions = await prisma.trainingSession.findMany({
    where: { startDate: { gte: new Date() }, status: { not: 'CANCELLED' } },
    orderBy: { startDate: 'asc' },
    take: 5,
    include: { training: true },
  });

  const kpis = [
    { label: 'Étudiants', value: data.students, icon: Users, accent: 'text-emerald-600' },
    { label: 'Formations', value: data.trainings, icon: GraduationCap, accent: 'text-blue-600' },
    {
      label: 'Sessions à venir',
      value: data.upcomingDates,
      icon: CalendarDays,
      accent: 'text-violet-600',
    },
    {
      label: 'Inscriptions actives',
      value: data.activeEnrollments,
      icon: FileText,
      accent: 'text-amber-600',
    },
    {
      label: 'Factures en attente',
      value: data.pendingInvoices,
      icon: CircleDollarSign,
      accent: 'text-rose-600',
    },
  ];

  const statusLabels: Record<string, string> = {
    PREPARATION: 'Préparation',
    OPEN: 'Ouverte',
    FULL: 'Complète',
    IN_PROGRESS: 'En cours',
    COMPLETED: 'Terminée',
    CANCELLED: 'Annulée',
  };

  return (
    <div className="p-8">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900">
          Bonjour{session.name ? `, ${session.name}` : ''} 👋
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Voici un aperçu de votre activité de formation.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-gray-500">{kpi.label}</p>
                <Icon className={`h-5 w-5 ${kpi.accent}`} />
              </div>
              <p className="mt-2 text-3xl font-bold text-gray-900">{kpi.value}</p>
            </div>
          );
        })}
      </section>

      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Prochaines sessions</h2>
          {recentSessions.length === 0 ? (
            <p className="text-sm text-gray-500">Aucune session programmée pour le moment.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {recentSessions.map((s) => (
                <li key={s.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900">{s.training.name}</p>
                    <p className="text-xs text-gray-500">
                      {s.startDate.toLocaleDateString('fr-FR')} →{' '}
                      {s.endDate.toLocaleDateString('fr-FR')} · {s.capacity} places
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
                    {statusLabels[s.status] ?? s.status}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-lg font-semibold text-gray-900">Accès rapide</h2>
          <p className="text-sm text-gray-500">
            Utilisez le menu latéral pour accéder aux différents modules : étudiants,
            formations, inscriptions, financements, facturation, questionnaires, documents,
            communications, automatisations et qualité.
          </p>
        </div>
      </section>
    </div>
  );
}
