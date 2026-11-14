import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { ROLE_PERMISSIONS, Role } from '@/lib/rbac';
import { Sidebar } from './sidebar';

export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session.isLoggedIn || !session.userId) {
    redirect('/login');
  }

  const role = session.role as Role;
  const permissions = ROLE_PERMISSIONS[role] ?? [];

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      <Sidebar role={role} permissions={permissions} />
      <main className="flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
