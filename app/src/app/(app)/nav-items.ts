import type { Permission } from '@/lib/rbac';

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  permission?: Permission;
};

export const navItems: NavItem[] = [
  { href: '/', label: 'Tableau de bord', icon: '📊', permission: 'dashboard.read' },
  { href: '/notifications', label: 'Notifications', icon: '🔔', permission: 'notification.read' },
  { href: '/students', label: 'Étudiants', icon: '👥', permission: 'student.read' },
  { href: '/companies', label: 'Entreprises', icon: '🏢', permission: 'company.read' },
  { href: '/trainings', label: 'Formations', icon: '📚', permission: 'training.read' },
  { href: '/sessions', label: 'Sessions', icon: '🗓️', permission: 'session.read' },
  { href: '/waitlists', label: 'Listes d’attente', icon: '⏳', permission: 'session.read' },
  { href: '/enrollments', label: 'Inscriptions', icon: '✍️', permission: 'enrollment.read' },
  { href: '/funding', label: 'Financements', icon: '🏦', permission: 'billing.read' },
  { href: '/funders', label: 'Financeurs', icon: '🏛️', permission: 'billing.read' },
  { href: '/billing/orders', label: 'Commandes', icon: '🧾', permission: 'billing.read' },
  { href: '/questionnaires', label: 'Questionnaires', icon: '📝', permission: 'questionnaire.read' },
  { href: '/surveys', label: 'Questionnaires formation', icon: '🎯', permission: 'questionnaire.read' },
  { href: '/documents', label: 'Documents', icon: '📄', permission: 'document.read' },
  { href: '/communications', label: 'Communications', icon: '💬', permission: 'communication.read' },
  { href: '/emails', label: 'Emails', icon: '📧', permission: 'email.read' },
  { href: '/automations', label: 'Automatisations', icon: '⚙️', permission: 'automation.read' },
  { href: '/automations/deliveries', label: 'Tentatives de webhook', icon: '🕸️', permission: 'automation.read' },
  { href: '/automations/tasks', label: 'File de tâches', icon: '🗂️', permission: 'automation.read' },
  { href: '/quality', label: 'Qualité', icon: '🛡️', permission: 'quality.read' },
  { href: '/admin', label: 'Administration', icon: '🔧', permission: 'admin.read' },
];
