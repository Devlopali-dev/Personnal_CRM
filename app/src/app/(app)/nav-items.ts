import {
  LayoutDashboard,
  Users,
  GraduationCap,
  ClipboardList,
  Landmark,
  FileText,
  CircleHelp,
  FolderOpen,
  MessagesSquare,
  Workflow,
  BadgeCheck,
  Settings,
  type LucideIcon,
} from 'lucide-react';
import type { Permission } from '@/lib/rbac';

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  permission?: Permission;
};

export const navItems: NavItem[] = [
  { href: '/', label: 'Tableau de bord', icon: LayoutDashboard, permission: 'dashboard.read' },
  { href: '/students', label: 'Étudiants', icon: Users, permission: 'student.read' },
  { href: '/trainings', label: 'Formations', icon: GraduationCap, permission: 'training.read' },
  { href: '/enrollments', label: 'Inscriptions', icon: ClipboardList, permission: 'enrollment.read' },
  { href: '/funding', label: 'Financements', icon: Landmark, permission: 'billing.read' },
  { href: '/billing', label: 'Facturation', icon: FileText, permission: 'billing.read' },
  { href: '/questionnaires', label: 'Questionnaires', icon: CircleHelp, permission: 'questionnaire.read' },
  { href: '/documents', label: 'Documents', icon: FolderOpen, permission: 'document.read' },
  { href: '/communications', label: 'Communications', icon: MessagesSquare, permission: 'communication.read' },
  { href: '/automations', label: 'Automatisations', icon: Workflow, permission: 'automation.read' },
  { href: '/quality', label: 'Qualité', icon: BadgeCheck, permission: 'quality.read' },
  { href: '/admin', label: 'Administration', icon: Settings, permission: 'admin.read' },
];
