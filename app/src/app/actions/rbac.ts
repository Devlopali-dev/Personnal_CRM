'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { ALL_PERMISSIONS, Role, invalidateRolePermissionCache } from '@/lib/rbac';

const RoleEnum = z.enum(['ADMIN', 'TRAINER', 'ASSISTANT', 'STUDENT']);

export type RolePermissionFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function updateRolePermissions(
  _prev: RolePermissionFormState | undefined,
  formData: FormData,
): Promise<RolePermissionFormState> {
  await requirePermission('admin.write');

  const roleParsed = RoleEnum.safeParse(formData.get('role'));
  if (!roleParsed.success) {
    return { formError: 'Rôle invalide.' };
  }
  const role = roleParsed.data as Role;

  const raw = formData.getAll('permission') as string[];
  const permissions = [...new Set(raw.filter((p): p is string => ALL_PERMISSIONS.includes(p as never)))];

  // Garde anti-verrouillage : on ne peut pas retirer admin.write au rôle Admin,
  // sinon plus personne ne pourrait gérer les rôles.
  if (role === Role.ADMIN && !permissions.includes('admin.write')) {
    return {
      formError:
        'Impossible de retirer la permission « Gérer les utilisateurs & permissions » (admin.write) au rôle Admin.',
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.rolePermission.deleteMany({ where: { role } });
    if (permissions.length > 0) {
      await tx.rolePermission.createMany({
        data: permissions.map((permission) => ({ role, permission })),
      });
    }
  });

  invalidateRolePermissionCache(role);

  await logAudit({
    action: 'update',
    entityType: 'Role',
    entityId: role,
    newValues: { role, permissions },
  });

  revalidatePath('/admin/permissions');
  return {};
}
