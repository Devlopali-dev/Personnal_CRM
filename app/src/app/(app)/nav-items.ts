import type { Permission } from '@/lib/rbac';

export type NavItem = {
  href: string;
  label: string;
  icon: string;
  section: string;
  permission?: Permission;
};

export const navItems: NavItem[] = [
  { href: '/', label: 'Tableau de bord', icon: '📊', section: 'Pilotage', permission: 'dashboard.read' },
  { href: '/notifications', label: 'Notifications', icon: '🔔', section: 'Pilotage', permission: 'notification.read' },
  { href: '/students', label: 'Étudiants', icon: '👥', section: 'Gestion', permission: 'student.read' },
  { href: '/companies', label: 'Entreprises', icon: '🏢', section: 'Gestion', permission: 'company.read' },
  { href: '/trainings', label: 'Formations', icon: '📚', section: 'Gestion', permission: 'training.read' },
  { href: '/sessions', label: 'Sessions', icon: '🗓️', section: 'Gestion', permission: 'session.read' },
  { href: '/waitlists', label: 'Listes d’attente', icon: '⏳', section: 'Gestion', permission: 'session.read' },
  { href: '/enrollments', label: 'Inscriptions', icon: '✍️', section: 'Gestion', permission: 'enrollment.read' },
  { href: '/funding', label: 'Financements', icon: '🏦', section: 'Financement', permission: 'billing.read' },
  { href: '/funders', label: 'Financeurs', icon: '🏛️', section: 'Financement', permission: 'billing.read' },
  { href: '/billing/orders', label: 'Commandes', icon: '🧾', section: 'Financement', permission: 'billing.read' },
  { href: '/questionnaires', label: 'Questionnaires', icon: '📝', section: 'Évaluation', permission: 'questionnaire.read' },
  { href: '/surveys', label: 'Questionnaires formation', icon: '🎯', section: 'Évaluation', permission: 'questionnaire.read' },
  { href: '/documents', label: 'Documents', icon: '📄', section: 'Documents & Communication', permission: 'document.read' },
  { href: '/communications', label: 'Communications', icon: '💬', section: 'Documents & Communication', permission: 'communication.read' },
  { href: '/emails', label: 'Emails', icon: '📧', section: 'Documents & Communication', permission: 'email.read' },
  { href: '/automations', label: 'Automatisations', icon: '⚙️', section: 'Automatisation', permission: 'automation.read' },
  { href: '/automations/deliveries', label: 'Tentatives de webhook', icon: '🕸️', section: 'Automatisation', permission: 'automation.read' },
  { href: '/automations/tasks', label: 'File de tâches', icon: '🗂️', section: 'Automatisation', permission: 'automation.read' },
  { href: '/quality', label: 'Qualité', icon: '🛡️', section: 'Administration', permission: 'quality.read' },
  { href: '/admin', label: 'Administration', icon: '🔧', section: 'Administration', permission: 'admin.read' },
];
