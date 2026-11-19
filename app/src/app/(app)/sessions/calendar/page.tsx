import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, GhostButton, PageHeader } from '@/components/ui';
import { fmtDate, fmtDateLong } from '@/lib/dates';

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PREPARATION: { label: 'Préparation', tone: 'amber' },
  OPEN: { label: 'Ouverte', tone: 'green' },
  FULL: { label: 'Complète', tone: 'red' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminée', tone: 'slate' },
  CANCELLED: { label: 'Annulée', tone: 'red' },
};

const WEEKDAYS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  await requirePermission('session.read');

  const { month } = await searchParams;
  const now = new Date();

  const [y, m] = month?.match(/^(\d{4})-(\d{2})$/)?.slice(1).map(Number) ?? [
    now.getFullYear(),
    now.getMonth() + 1,
  ];
  const firstOfMonth = new Date(y, m - 1, 1);
  const lastOfMonth = new Date(y, m, 0);

  const sessions = await prisma.trainingSession.findMany({
    where: {
      status: { not: 'CANCELLED' },
      startDate: { gte: firstOfMonth, lt: new Date(y, m, 1) },
    },
    orderBy: { startDate: 'asc' },
    include: { training: true, _count: { select: { enrollments: true } } },
  });

  const byDay = new Map<number, typeof sessions>();
  for (const s of sessions) {
    const day = s.startDate.getDate();
    const list = byDay.get(day) ?? [];
    list.push(s);
    byDay.set(day, list);
  }

  const mondayFirst = new Date(y, m - 1, 1);
  const weekdayOffset = (mondayFirst.getDay() + 6) % 7;
  const cells: (number | null)[] = [
    ...Array.from({ length: weekdayOffset }, () => null),
    ...Array.from({ length: lastOfMonth.getDate() }, (_, i) => i + 1),
  ];

  const prev = new Date(y, m - 2, 1);
  const next = new Date(y, m, 1);

  return (
    <>
      <PageHeader
        title="Calendrier des sessions"
        subtitle={`${fmtDateLong(firstOfMonth)}`}
        actions={
          <div className="flex gap-2">
            <Link href={`/sessions/calendar?month=${monthKey(prev)}`}>
              <GhostButton>Mois précédent</GhostButton>
            </Link>
            <Link href={`/sessions/calendar?month=${monthKey(next)}`}>
              <GhostButton>Mois suivant</GhostButton>
            </Link>
            <Link href="/sessions">
              <GhostButton>Liste</GhostButton>
            </Link>
          </div>
        }
      />

      <Card className="overflow-hidden">
        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50">
          {WEEKDAYS.map((d) => (
            <div key={d} className="p-2 text-center text-xs font-medium uppercase text-slate-500">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {cells.map((day, i) => {
            const isToday =
              day != null && day === now.getDate() && m === now.getMonth() + 1 && y === now.getFullYear();
            const daySessions = day != null ? byDay.get(day) ?? [] : [];
            return (
              <div
                key={i}
                className={`min-h-24 border-b border-slate-100 p-2 ${day == null ? 'bg-slate-50' : ''}`}
              >
                {day != null && (
                  <>
                    <div
                      className={`mb-1 text-sm font-medium ${isToday ? 'text-blue-600' : 'text-slate-700'}`}
                    >
                      {day}
                    </div>
                    <div className="space-y-1">
                      {daySessions.map((s) => (
                        <Link
                          key={s.id}
                          href={`/sessions/${s.id}`}
                          className="block rounded-md bg-blue-50 px-2 py-1 text-xs text-blue-700 hover:bg-blue-100"
                        >
                          <span className="font-semibold">
                            {fmtDate(s.startDate).split(' ')[1] ?? ''}
                          </span>{' '}
                          {s.training.name}
                          <span className="ml-1 text-blue-500">
                            ({s._count.enrollments}/{s.capacity})
                          </span>
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <div className="mt-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Légende
        </h2>
        <div className="flex flex-wrap gap-2">
          {Object.entries(statusLabels).map(([key, v]) => (
            <Badge key={key} tone={v.tone}>
              {v.label}
            </Badge>
          ))}
        </div>
      </div>
    </>
  );
}
