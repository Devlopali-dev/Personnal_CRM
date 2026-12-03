import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { PERMISSION_GROUPS, ROLE_LABELS, Role, type Permission } from '@/lib/rbac-catalog';
import { RolePermissionsForm } from '@/components/role-permissions-form';
import { Card, PageHeader } from '@/components/ui';

export default async function PermissionsPage() {
  await requirePermission('admin.write');

  const rows = await prisma.rolePermission.findMany({
    orderBy: [{ role: 'asc' }, { permission: 'asc' }],
  });

  const byRole = new Map<Role, Permission[]>();
  for (const row of rows) {
    const role = row.role as Role;
    const list = byRole.get(role) ?? [];
    list.push(row.permission as Permission);
    byRole.set(role, list);
  }

  const roles = Object.values(Role);

  return (
    <>
      <PageHeader
        title="Permissions par rôle"
        subtitle="Gérez les permissions accordées à chaque rôle. Les modifications prennent effet immédiatement."
        actions={
          <Link href="/admin">
            <span className="text-sm font-medium text-blue-600 hover:underline">
              ← Retour à l&apos;administration
            </span>
          </Link>
        }
      />
      <div className="space-y-6">
        {roles.map((role) => (
          <Card key={role}>
            <div className="border-b border-slate-200 px-5 py-4">
              <h2 className="text-sm font-semibold text-slate-900">{ROLE_LABELS[role]}</h2>
              <p className="text-xs text-slate-500">{role}</p>
            </div>
            <div className="p-5">
              <RolePermissionsForm
                role={role}
                roleLabel={ROLE_LABELS[role]}
                groups={PERMISSION_GROUPS}
                initial={byRole.get(role) ?? []}
              />
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
