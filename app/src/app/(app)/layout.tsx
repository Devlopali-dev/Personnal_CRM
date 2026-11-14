import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { getPermissionsForRole, Role } from '@/lib/rbac';
import { Sidebar } from './sidebar';
import { TopHeader } from './top-header';

export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();

  if (!session.isLoggedIn || !session.userId) {
    redirect('/login');
  }

  const role = session.role as Role;
  const permissions = await getPermissionsForRole(role);

  return (
    <div className="flex h-screen overflow-hidden bg-slate-100">
      <Sidebar role={role} permissions={permissions} />
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopHeader />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
    </div>
  );
}
