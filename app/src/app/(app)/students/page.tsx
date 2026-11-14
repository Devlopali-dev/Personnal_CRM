import Link from 'next/link';
import { prisma } from '@/lib/db';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const adminStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  RECEIVED: { label: 'Reçu', tone: 'blue' },
  INCOMPLETE: { label: 'Incomplet', tone: 'red' },
  AWAITING_FUNDING: { label: 'En attente financement', tone: 'amber' },
  VALIDATED: { label: 'Validé', tone: 'green' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminé', tone: 'slate' },
  CANCELLED: { label: 'Annulé', tone: 'red' },
};

export default async function StudentsPage() {
  const students = await prisma.student.findMany({
    where: { isArchived: false },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    include: {
      company: true,
      enrollments: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: { training: true },
      },
    },
  });

  return (
    <>
      <PageHeader
        title="Étudiants"
        actions={
          <Link href="/students/new">
            <PrimaryButton>+ Nouvel étudiant</PrimaryButton>
          </Link>
        }
      />
      <TableShell>
        <TableHead cols={['', 'Nom', 'Email', 'Entreprise', 'Formation', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {students.map((s) => {
            const status = adminStatusLabels[s.enrollments[0]?.adminStatus ?? 'RECEIVED'];
            return (
              <tr key={s.id} className="cursor-pointer hover:bg-slate-50">
                <td className="p-3">
                  <input type="checkbox" className="accent-blue-600" />
                </td>
                <td className="p-3 font-medium text-slate-900">
                  <Link href={`/students/${s.id}`}>
                    {s.lastName}, {s.firstName}
                  </Link>
                </td>
                <td className="p-3 text-slate-600">{s.email ?? '—'}</td>
                <td className="p-3 text-slate-600">{s.company?.name ?? '—'}</td>
                <td className="p-3 text-slate-600">{s.enrollments[0]?.training.name ?? '—'}</td>
                <td className="p-3">
                  <Badge tone={status.tone}>{status.label}</Badge>
                </td>
              </tr>
            );
          })}
          {students.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-slate-500">
                Aucun étudiant.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
