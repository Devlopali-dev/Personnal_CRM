// Catalogue RBAC sans dépendance (ni server-only, ni prisma) — importable par
// le seed (tsx / Node) et par l'app. `rbac.ts` ré-exporte et y ajoute la
// résolution pilotée par la base (RolePermission, Phase 2).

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

// Catalogue des permissions par rôle. Source de vérité du seed `RolePermission`.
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
