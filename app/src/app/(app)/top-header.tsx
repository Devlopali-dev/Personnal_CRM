'use client';

import { Search } from 'lucide-react';

export function TopHeader() {
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3 shadow-sm">
      <div className="relative w-72">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          placeholder="Recherche globale..."
          className="w-full rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm placeholder-slate-400 focus:border-blue-500 focus:outline-none focus:ring-blue-500"
        />
      </div>
      <div className="text-sm text-slate-500">
        Période :{' '}
        <select className="rounded border border-slate-300 px-2 py-1 text-sm focus:border-blue-500 focus:outline-none">
          <option>2026</option>
          <option>2025</option>
        </select>
      </div>
    </header>
  );
}
