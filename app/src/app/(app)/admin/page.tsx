import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { canAsync, Role } from '@/lib/rbac';
import { Badge, GhostButton, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

const roleLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  ADMIN: { label: 'Admin', tone: 'blue' },
  TRAINER: { label: 'Formateur', tone: 'green' },
  ASSISTANT: { label: 'Assistant', tone: 'amber' },
  STUDENT: { label: 'Étudiant', tone: 'slate' },
};

export default async function AdminPage() {
  const user = await requirePermission('admin.read');
  const canManagePermissions = await canAsync(user.role as Role, 'admin.write');

  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'asc' },
  });

  return (
    <>
      <PageHeader
        title="Administration"
        subtitle="Utilisateurs, rôles et permissions de l'organisme."
        actions={
          <>
            <Link href="/admin/audit">
              <GhostButton>Journal d&apos;audit</GhostButton>
            </Link>
            <Link href="/admin/config">
              <GhostButton>Configuration</GhostButton>
            </Link>
            {canManagePermissions && (
              <Link href="/admin/permissions">
                <GhostButton>Permissions</GhostButton>
              </Link>
            )}
            <Link href="/admin/new">
              <PrimaryButton>+ Nouvel utilisateur</PrimaryButton>
            </Link>
          </>
        }
      />
      <TableShell>
        <TableHead cols={['Nom', 'Email', 'Rôle', 'Actif', 'Dernière connexion']} />
        <tbody className="divide-y divide-slate-200">
          {users.map((u) => (
            <tr key={u.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/admin/${u.id}`} className="text-blue-600 hover:underline">
                  {u.name ?? '—'}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{u.email}</td>
              <td className="p-3">
                <Badge tone={roleLabels[u.role]?.tone ?? 'slate'}>
                  {roleLabels[u.role]?.label ?? u.role}
                </Badge>
              </td>
              <td className="p-3">
                <Badge tone={u.isActive ? 'green' : 'slate'}>
                  {u.isActive ? 'Actif' : 'Inactif'}
                </Badge>
              </td>
              <td className="p-3 text-slate-600">
                {u.lastLoginAt ? fmtDate(u.lastLoginAt) : '—'}
              </td>
            </tr>
          ))}
          {users.length === 0 && (
            <tr>
              <td colSpan={5} className="p-6 text-center text-slate-500">
                Aucun utilisateur.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
