import 'server-only';
import { prisma } from '@/lib/db';
import {
  ALL_PERMISSIONS,
  PERMISSION_GROUPS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  Role,
  type Permission,
} from './rbac-catalog';

export { ALL_PERMISSIONS, PERMISSION_GROUPS, ROLE_LABELS, ROLE_PERMISSIONS, Role };
export type { Permission };

export function can(role: Role, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role];
  return perms?.includes(permission) ?? false;
}

export function hasAny(role: Role, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}

// Cache mémoire des permissions résolues depuis la base (Phase 2).
// La table `RolePermission` est la source de vérité une fois seedée ;
// on retombe sur le catalogue statique `ROLE_PERMISSIONS` si elle est vide.
const rolePermissionCache = new Map<Role, readonly Permission[]>();

export async function getPermissionsForRole(role: Role): Promise<readonly Permission[]> {
  const cached = rolePermissionCache.get(role);
  if (cached) return cached;

  const rows = await prisma.rolePermission.findMany({
    where: { role },
    select: { permission: true },
  });

  if (rows.length === 0) {
    return ROLE_PERMISSIONS[role] ?? [];
  }

  const permissions = rows.map((r) => r.permission as Permission);
  rolePermissionCache.set(role, permissions);
  return permissions;
}

export async function canAsync(role: Role, permission: Permission): Promise<boolean> {
  const permissions = await getPermissionsForRole(role);
  return permissions.includes(permission);
}

// Invalide le cache mémoire des permissions — à appeler après toute
// modification des `RolePermission` (ex. édition des rôles côté admin).
export function invalidateRolePermissionCache(role?: Role) {
  if (role) {
    rolePermissionCache.delete(role);
  } else {
    rolePermissionCache.clear();
  }
}
