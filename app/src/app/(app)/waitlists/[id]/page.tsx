import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { canAsync, Role } from '@/lib/rbac';
import { removeWaitlistEntry, setWaitlistStatus } from '@/app/actions/waitlists';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  WAITING: { label: 'En attente', tone: 'amber' },
  OFFERED: { label: 'Proposée', tone: 'blue' },
  ACCEPTED: { label: 'Acceptée', tone: 'green' },
  DECLINED: { label: 'Refusée', tone: 'red' },
  CANCELLED: { label: 'Annulée', tone: 'slate' },
};

const dateFmt = (d: Date) => d.toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });

export default async function WaitlistEntryDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission('session.read');
  const canWrite = await canAsync(user.role as Role, 'session.write');
  const { id } = await params;

  const entry = await prisma.waitlistEntry.findUnique({
    where: { id },
    include: {
      session: { include: { training: true } },
      student: true,
    },
  });

  if (!entry) notFound();

  return (
    <>
      <Link href="/waitlists" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader
        title={`${entry.student.lastName} ${entry.student.firstName}`}
        actions={
          <>
            {canWrite && (
              <Link href={`/waitlists/${entry.id}/edit`}>
                <PrimaryButton>Modifier</PrimaryButton>
              </Link>
            )}
            {canWrite && (
              <form action={removeWaitlistEntry}>
                <input type="hidden" name="id" value={entry.id} />
                <GhostButton>Retirer de la liste</GhostButton>
              </form>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-4">
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Session
          </h2>
          <p className="text-lg font-medium text-slate-900">
            {entry.session.name ?? entry.session.startDate.toLocaleDateString('fr-FR')}
          </p>
          <p className="text-sm text-slate-600">{entry.session.training.name}</p>
          <p className="mt-1 text-sm text-slate-500">{dateFmt(entry.session.startDate)}</p>
        </Card>

        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
            Étudiant
          </h2>
          <p className="text-lg font-medium text-slate-900">
            <Link href={`/students/${entry.student.id}`} className="hover:text-blue-600 hover:underline">
              {entry.student.lastName} {entry.student.firstName}
            </Link>
          </p>
          <p className="text-sm text-slate-600">{entry.student.email ?? '—'}</p>
        </Card>
      </div>

      <Card className="mt-4 p-5">
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">Position</h2>
        <div className="flex items-center gap-4">
          <span className="text-3xl font-bold text-slate-900">{entry.position}</span>
          <Badge tone={statusLabels[entry.status]?.tone ?? 'slate'}>
            {statusLabels[entry.status]?.label ?? entry.status}
          </Badge>
          {canWrite && (
            <div className="ml-auto flex flex-wrap gap-2">
              {entry.status === 'WAITING' && (
                <>
                  <form action={setWaitlistStatus}>
                    <input type="hidden" name="id" value={entry.id} />
                    <input type="hidden" name="status" value="OFFERED" />
                    <PrimaryButton>Proposer une place</PrimaryButton>
                  </form>
                  <form action={setWaitlistStatus}>
                    <input type="hidden" name="id" value={entry.id} />
                    <input type="hidden" name="status" value="CANCELLED" />
                    <GhostButton>Annuler la demande</GhostButton>
                  </form>
                </>
              )}
              {entry.status === 'OFFERED' && (
                <>
                  <form action={setWaitlistStatus}>
                    <input type="hidden" name="id" value={entry.id} />
                    <input type="hidden" name="status" value="ACCEPTED" />
                    <PrimaryButton>Accepter la place</PrimaryButton>
                  </form>
                  <form action={setWaitlistStatus}>
                    <input type="hidden" name="id" value={entry.id} />
                    <input type="hidden" name="status" value="DECLINED" />
                    <GhostButton>Refuser la place</GhostButton>
                  </form>
                </>
              )}
            </div>
          )}
        </div>
      </Card>

        <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-500">Profil de l&apos;étudiant</h2>
      <TableShell>
        <TableHead cols={['Émail', 'Téléphone', 'Poste']} />
        <tbody className="divide-y divide-slate-200">
          <tr>
            <td className="p-3 text-slate-600">{entry.student.email ?? '—'}</td>
            <td className="p-3 text-slate-600">{entry.student.phone ?? '—'}</td>
            <td className="p-3 text-slate-600">{entry.student.jobTitle ?? '—'}</td>
          </tr>
        </tbody>
      </TableShell>
    </>
  );
}
