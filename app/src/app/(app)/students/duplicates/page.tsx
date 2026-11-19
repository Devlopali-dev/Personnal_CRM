import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { mergeStudents } from '@/app/actions/students';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';

type Group = {
  key: string;
  kind: 'email' | 'name';
  students: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    city: string | null;
    companyName: string | null;
    enrollmentCount: number;
  }[];
};

export default async function StudentDuplicatesPage() {
  await requirePermission('student.read');

  const students = await prisma.student.findMany({
    where: { isArchived: false },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    include: {
      company: true,
      _count: { select: { enrollments: true } },
    },
  });

  const groups = new Map<string, Group>();
  const emailIndex = new Map<string, string>();

  for (const s of students) {
    const email = s.email?.trim().toLowerCase();
    if (email) {
      const existing = emailIndex.get(email);
      if (existing) {
        groups.get(existing)!.students.push(toEntry(s));
      } else {
        const groupKey = `email:${email}`;
        emailIndex.set(email, groupKey);
        groups.set(groupKey, { key: groupKey, kind: 'email', students: [toEntry(s)] });
      }
    }
  }

  const byName = new Map<string, string>();
  for (const s of students) {
    const key = `${s.lastName.toLowerCase()}|${s.firstName.toLowerCase()}`;
    const groupKey = `name:${key}`;
    const existing = byName.get(key);
    if (existing) {
      groups.get(existing)!.students.push(toEntry(s));
    } else {
      byName.set(key, groupKey);
      groups.set(groupKey, { key: groupKey, kind: 'name', students: [toEntry(s)] });
    }
  }

  const visible = [...groups.values()].filter((g) => g.students.length > 1);

  return (
    <>
      <PageHeader
        title="Doublons détectés"
        subtitle={`${visible.length} groupe${visible.length > 1 ? 's' : ''} d'étudiants potentiellement en doublon`}
        actions={
          <Link href="/students">
            <GhostButton>Retour aux étudiants</GhostButton>
          </Link>
        }
      />

      {visible.length === 0 && (
        <Card className="p-5">
          <p className="text-slate-500">Aucun doublon détecté.</p>
        </Card>
      )}

      {visible.map((group) => (
        <Card key={group.key} className="mb-4 overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
              {group.kind === 'email' ? 'Même adresse email' : 'Même nom et prénom'}
            </h2>
            <Badge tone="amber">{group.students.length} étudiants</Badge>
          </div>
          <div className="divide-y divide-slate-100">
            {group.students.map((s) => (
              <div key={s.id} className="flex items-center justify-between px-5 py-3">
                <div>
                  <Link
                    href={`/students/${s.id}`}
                    className="font-medium text-slate-900 hover:underline"
                  >
                    {s.lastName}, {s.firstName}
                  </Link>
                  <p className="text-sm text-slate-500">
                    {[s.email, s.companyName, s.city].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <p className="text-sm text-slate-500">
                  {s.enrollmentCount} inscription{s.enrollmentCount > 1 ? 's' : ''}
                </p>
              </div>
            ))}
          </div>
          <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">
            <form action={mergeStudents} className="flex items-end gap-2">
              <input type="hidden" name="mergeId" value={group.students[1].id} />
              <input type="hidden" name="keepId" value={group.students[0].id} />
              <PrimaryButton>
                Fusionner dans {group.students[0].firstName} {group.students[0].lastName}
              </PrimaryButton>
            </form>
          </div>
        </Card>
      ))}
    </>
  );
}

function toEntry(s: {
  id: string;
  firstName: string;
  lastName: string;
  email: string | null;
  city: string | null;
  company: { name: string } | null;
  _count: { enrollments: number };
}) {
  return {
    id: s.id,
    firstName: s.firstName,
    lastName: s.lastName,
    email: s.email,
    city: s.city,
    companyName: s.company?.name ?? null,
    enrollmentCount: s._count.enrollments,
  };
}
