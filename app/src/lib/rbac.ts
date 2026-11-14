import 'server-only';

export enum Role {
  ADMIN = 'ADMIN',
  TRAINER = 'TRAINER',
  ASSISTANT = 'ASSISTANT',
  STUDENT = 'STUDENT',
}

export type Permission =
  | 'dashboard.read'
  | 'student.read'
  | 'student.write'
  | 'training.read'
  | 'training.write'
  | 'session.read'
  | 'session.write'
  | 'enrollment.read'
  | 'enrollment.write'
  | 'billing.read'
  | 'billing.write'
  | 'document.read'
  | 'document.write'
  | 'questionnaire.read'
  | 'questionnaire.write'
  | 'quality.read'
  | 'quality.write'
  | 'communication.read'
  | 'communication.write'
  | 'automation.read'
  | 'automation.write'
  | 'admin.read'
  | 'admin.write';

// Catalogue des permissions par rôle (phase 1). Alimentera la table
// `RolePermission` lors du seed (Phase 2).
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  [Role.ADMIN]: [
    'dashboard.read',
    'student.read',
    'student.write',
    'training.read',
    'training.write',
    'session.read',
    'session.write',
    'enrollment.read',
    'enrollment.write',
    'billing.read',
    'billing.write',
    'document.read',
    'document.write',
    'questionnaire.read',
    'questionnaire.write',
    'quality.read',
    'quality.write',
    'communication.read',
    'communication.write',
    'automation.read',
    'automation.write',
    'admin.read',
    'admin.write',
  ],
  [Role.TRAINER]: [
    'dashboard.read',
    'student.read',
    'training.read',
    'session.read',
    'session.write',
    'enrollment.read',
    'questionnaire.read',
    'questionnaire.write',
    'quality.read',
    'quality.write',
    'communication.read',
  ],
  [Role.ASSISTANT]: [
    'dashboard.read',
    'student.read',
    'student.write',
    'training.read',
    'session.read',
    'session.write',
    'enrollment.read',
    'enrollment.write',
    'billing.read',
    'billing.write',
    'document.read',
    'document.write',
    'questionnaire.read',
    'questionnaire.write',
    'communication.read',
    'communication.write',
  ],
  [Role.STUDENT]: [
    'dashboard.read',
    'document.read',
    'questionnaire.read',
    'questionnaire.write',
    'communication.read',
  ],
};

export function can(role: Role, permission: Permission): boolean {
  const perms = ROLE_PERMISSIONS[role];
  return perms?.includes(permission) ?? false;
}

export function hasAny(role: Role, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => can(role, p));
}
