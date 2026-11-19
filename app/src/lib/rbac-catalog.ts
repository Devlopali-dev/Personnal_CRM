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
  | 'company.read'
  | 'company.write'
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
  | 'email.read'
  | 'email.write'
  | 'automation.read'
  | 'automation.write'
  | 'notification.read'
  | 'notification.write'
  | 'admin.read'
  | 'admin.write';

// Catalogue des permissions par rôle. Source de vérité du seed `RolePermission`.
export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  [Role.ADMIN]: [
    'dashboard.read',
    'student.read',
    'student.write',
    'company.read',
    'company.write',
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
    'email.read',
    'email.write',
    'automation.read',
    'automation.write',
    'notification.read',
    'notification.write',
    'admin.read',
    'admin.write',
  ],
  [Role.TRAINER]: [
    'dashboard.read',
    'student.read',
    'company.read',
    'training.read',
    'session.read',
    'session.write',
    'enrollment.read',
    'questionnaire.read',
    'questionnaire.write',
    'quality.read',
    'quality.write',
    'communication.read',
    'email.read',
    'notification.read',
    'notification.write',
  ],
  [Role.ASSISTANT]: [
    'dashboard.read',
    'student.read',
    'student.write',
    'company.read',
    'company.write',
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
    'email.read',
    'email.write',
    'notification.read',
    'notification.write',
  ],
  [Role.STUDENT]: [
    'dashboard.read',
    'document.read',
    'questionnaire.read',
    'questionnaire.write',
    'communication.read',
    'notification.read',
    'notification.write',
  ],
};

export const ROLE_LABELS: Record<Role, string> = {
  [Role.ADMIN]: 'Admin',
  [Role.TRAINER]: 'Formateur',
  [Role.ASSISTANT]: 'Assistant',
  [Role.STUDENT]: 'Étudiant',
};

// Regroupement des permissions par domaine pour l'UI d'édition des rôles.
export type PermissionGroup = {
  label: string;
  permissions: readonly { permission: Permission; label: string }[];
};

export const PERMISSION_GROUPS: readonly PermissionGroup[] = [
  {
    label: 'Tableau de bord',
    permissions: [{ permission: 'dashboard.read', label: 'Consulter le tableau de bord' }],
  },
  {
    label: 'Étudiants',
    permissions: [
      { permission: 'student.read', label: 'Consulter les étudiants' },
      { permission: 'student.write', label: 'Créer / modifier les étudiants' },
    ],
  },
  {
    label: 'Entreprises',
    permissions: [
      { permission: 'company.read', label: 'Consulter les entreprises' },
      { permission: 'company.write', label: 'Créer / modifier les entreprises' },
    ],
  },
  {
    label: 'Formations',
    permissions: [
      { permission: 'training.read', label: 'Consulter les formations' },
      { permission: 'training.write', label: 'Créer / modifier les formations' },
    ],
  },
  {
    label: 'Sessions',
    permissions: [
      { permission: 'session.read', label: 'Consulter les sessions' },
      { permission: 'session.write', label: 'Créer / modifier les sessions' },
    ],
  },
  {
    label: 'Inscriptions',
    permissions: [
      { permission: 'enrollment.read', label: 'Consulter les inscriptions' },
      { permission: 'enrollment.write', label: 'Créer / modifier les inscriptions' },
    ],
  },
  {
    label: 'Financements & facturation',
    permissions: [
      { permission: 'billing.read', label: 'Consulter financements & factures' },
      { permission: 'billing.write', label: 'Créer / modifier financements & factures' },
    ],
  },
  {
    label: 'Questionnaires',
    permissions: [
      { permission: 'questionnaire.read', label: 'Consulter les questionnaires' },
      { permission: 'questionnaire.write', label: 'Créer / modifier les questionnaires' },
    ],
  },
  {
    label: 'Documents',
    permissions: [
      { permission: 'document.read', label: 'Consulter les documents' },
      { permission: 'document.write', label: 'Créer / générer les documents' },
    ],
  },
  {
    label: 'Communications',
    permissions: [
      { permission: 'communication.read', label: 'Consulter les communications' },
      { permission: 'communication.write', label: 'Créer / modifier les communications' },
    ],
  },
  {
    label: 'Emails',
    permissions: [
      { permission: 'email.read', label: 'Consulter les emails' },
      { permission: 'email.write', label: 'Créer / modifier les emails' },
    ],
  },
  {
    label: 'Automatisations',
    permissions: [
      { permission: 'automation.read', label: 'Consulter les automatisations' },
      { permission: 'automation.write', label: 'Créer / modifier les automatisations' },
    ],
  },
  {
    label: 'Qualité',
    permissions: [
      { permission: 'quality.read', label: 'Consulter la qualité' },
      { permission: 'quality.write', label: 'Créer / modifier les actions qualité' },
    ],
  },
  {
    label: 'Notifications',
    permissions: [
      { permission: 'notification.read', label: 'Consulter ses notifications' },
      { permission: 'notification.write', label: 'Gérer ses notifications' },
    ],
  },
  {
    label: 'Administration',
    permissions: [
      { permission: 'admin.read', label: 'Consulter l’administration' },
      { permission: 'admin.write', label: 'Gérer les utilisateurs & permissions' },
    ],
  },
];

export const ALL_PERMISSIONS: readonly Permission[] = PERMISSION_GROUPS.flatMap((g) =>
  g.permissions.map((p) => p.permission),
);
