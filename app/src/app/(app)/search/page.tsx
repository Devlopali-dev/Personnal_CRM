import Link from 'next/link';
import { prisma } from '@/lib/db';
import { Badge, Card, PageHeader } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PREPARATION: { label: 'Préparation', tone: 'amber' },
  OPEN: { label: 'Ouverte', tone: 'green' },
  FULL: { label: 'Complète', tone: 'red' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminée', tone: 'slate' },
  CANCELLED: { label: 'Annulée', tone: 'red' },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = (q ?? '').trim();

  if (!query) {
    return (
      <>
        <PageHeader title="Recherche" subtitle="Saisissez un terme dans la barre de recherche." />
        <p className="text-slate-500">Aucune recherche effectuée.</p>
      </>
    );
  }

  const contains = { contains: query, mode: 'insensitive' as const };

  const [students, trainings, sessions, companies] = await Promise.all([
    prisma.student.findMany({
      where: {
        isArchived: false,
        OR: [{ firstName: contains }, { lastName: contains }, { email: contains }, { city: contains }],
      },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      take: 20,
      include: { company: true },
    }),
    prisma.training.findMany({
      where: {
        isArchived: false,
        OR: [{ name: contains }, { reference: contains }],
      },
      orderBy: { name: 'asc' },
      take: 20,
    }),
    prisma.trainingSession.findMany({
      where: {
        status: { not: 'CANCELLED' },
        OR: [{ name: contains }, { training: { name: contains } }],
      },
      orderBy: { startDate: 'desc' },
      take: 20,
      include: { training: true },
    }),
    prisma.company.findMany({
      where: {
        OR: [{ name: contains }, { siret: contains }],
      },
      orderBy: { name: 'asc' },
      take: 20,
    }),
  ]);

  const total = students.length + trainings.length + sessions.length + companies.length;

  return (
    <>
      <PageHeader
        title="Résultats de recherche"
        subtitle={`« ${query} » — ${total} résultat${total > 1 ? 's' : ''}`}
      />

      {students.length > 0 && (
        <Card className="mb-4 p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Étudiants ({students.length})
          </h2>
          <ul className="divide-y divide-slate-100">
            {students.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/students/${s.id}`}
                  className="flex items-center justify-between py-2 hover:bg-slate-50"
                >
                  <span className="font-medium text-slate-900">
                    {s.lastName}, {s.firstName}
                  </span>
                  <span className="text-sm text-slate-500">
                    {s.company?.name ?? s.city ?? s.email ?? ''}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {trainings.length > 0 && (
        <Card className="mb-4 p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Formations ({trainings.length})
          </h2>
          <ul className="divide-y divide-slate-100">
            {trainings.map((t) => (
              <li key={t.id}>
                <Link
                  href={`/trainings/${t.id}`}
                  className="flex items-center justify-between py-2 hover:bg-slate-50"
                >
                  <span className="font-medium text-slate-900">{t.name}</span>
                  <span className="text-sm text-slate-500">{t.reference}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {sessions.length > 0 && (
        <Card className="mb-4 p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Sessions ({sessions.length})
          </h2>
          <ul className="divide-y divide-slate-100">
            {sessions.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/sessions/${s.id}`}
                  className="flex items-center justify-between py-2 hover:bg-slate-50"
                >
                  <span className="font-medium text-slate-900">
                    {s.name ?? s.training.name} — {fmtDate(s.startDate)}
                  </span>
                  <Badge tone={statusLabels[s.status]?.tone ?? 'slate'}>
                    {statusLabels[s.status]?.label ?? s.status}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {companies.length > 0 && (
        <Card className="mb-4 p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Entreprises ({companies.length})
          </h2>
          <ul className="divide-y divide-slate-100">
            {companies.map((c) => (
              <li key={c.id}>
                <Link
                  href={`/companies/${c.id}`}
                  className="flex items-center justify-between py-2 hover:bg-slate-50"
                >
                  <span className="font-medium text-slate-900">{c.name}</span>
                  <span className="text-sm text-slate-500">{c.siret ?? ''}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {total === 0 && (
        <p className="text-slate-500">Aucun résultat pour cette recherche.</p>
      )}
    </>
  );
}
