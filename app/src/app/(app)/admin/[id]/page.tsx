import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { toggleUserActive } from '@/app/actions/admin';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

const roleLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  ADMIN: { label: 'Admin', tone: 'blue' },
  TRAINER: { label: 'Formateur', tone: 'green' },
  ASSISTANT: { label: 'Assistant', tone: 'amber' },
  STUDENT: { label: 'Étudiant', tone: 'slate' },
};

export default async function AdminUserDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('admin.read');

  const { id } = await params;

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) notFound();

  return (
    <>
      <PageHeader
        title={user.name ?? user.email}
        actions={
          <>
            <Link href="/admin">
              <span className="text-sm font-medium text-blue-600 hover:underline">
                ← Retour à l&apos;administration
              </span>
            </Link>
            <Link href={`/admin/${user.id}/edit`}>
              <PrimaryButton>Modifier</PrimaryButton>
            </Link>
            <form action={toggleUserActive}>
              <input type="hidden" name="id" value={user.id} />
              <GhostButton>{user.isActive ? 'Désactiver' : 'Réactiver'}</GhostButton>
            </form>
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Nom</dt>
            <dd className="font-medium text-slate-900">{user.name ?? '—'}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Email</dt>
            <dd className="font-medium text-slate-900">{user.email}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Rôle</dt>
            <dd>
              <Badge tone={roleLabels[user.role]?.tone ?? 'slate'}>
                {roleLabels[user.role]?.label ?? user.role}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Statut</dt>
            <dd>
              <Badge tone={user.isActive ? 'green' : 'slate'}>
                {user.isActive ? 'Actif' : 'Inactif'}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Dernière connexion</dt>
            <dd className="font-medium text-slate-900">{fmtDate(user.lastLoginAt)}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Créé le</dt>
            <dd className="font-medium text-slate-900">{fmtDate(user.createdAt)}</dd>
          </div>
        </dl>
      </Card>
    </>
  );
}
