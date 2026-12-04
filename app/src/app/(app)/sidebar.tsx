'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { navItems } from './nav-items';
import { logout } from '@/app/actions/auth';
import type { Permission } from '@/lib/rbac';

export function Sidebar({ role, permissions }: { role: string; permissions: readonly Permission[] }) {
  const pathname = usePathname();

  const visible = navItems.filter(
    (item) => !item.permission || permissions.includes(item.permission),
  );

  const groups = new Map<string, typeof visible>();
  for (const item of visible) {
    const list = groups.get(item.section) ?? [];
    list.push(item);
    groups.set(item.section, list);
  }

  const activeHref =
    visible
      .map((item) => item.href)
      .filter(
        (href) => href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`),
      )
      .sort((a, b) => b.length - a.length)[0];

  return (
    <aside className="flex h-full w-60 shrink-0 flex-col bg-slate-900 text-slate-200">
      <div className="bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-4 text-lg font-bold text-white">
        ♻️ Éco-Formation ERP
      </div>
      <nav className="flex-1 space-y-0.5 overflow-y-auto py-2">
        {Array.from(groups.entries()).map(([section, items]) => (
          <div key={section}>
            <div className="px-4 pb-1 pt-3 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {section}
            </div>
            {items.map((item) => {
              const active = item.href === activeHref;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex w-full items-center gap-2 px-4 py-2 text-sm transition-colors ${
                    active ? 'bg-blue-700 text-white' : 'hover:bg-slate-800'
                  }`}
                >
                  <span>{item.icon}</span>
                  {item.label}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="border-t border-slate-700 p-3 text-xs">
        <div className="font-semibold text-slate-100">Rôle : {role}</div>
        <form action={logout}>
          <button
            type="submit"
            className="mt-2 flex w-full items-center gap-2 rounded px-2 py-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            Déconnexion
          </button>
        </form>
      </div>
    </aside>
  );
}
