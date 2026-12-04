import type { ReactNode } from 'react';
import Link from 'next/link';

type Tone = 'green' | 'blue' | 'amber' | 'red' | 'slate';

const toneClasses: Record<Tone, string> = {
  green: 'bg-green-100 text-green-700',
  blue: 'bg-blue-100 text-blue-700',
  amber: 'bg-amber-100 text-amber-700',
  red: 'bg-red-100 text-red-700',
  slate: 'bg-slate-200 text-slate-600',
};

export function Badge({ tone = 'slate', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${toneClasses[tone]}`}>
      {children}
    </span>
  );
}

export function Card({
  children,
  className = '',
  'data-id': dataId,
}: {
  children: ReactNode;
  className?: string;
  'data-id'?: string;
}) {
  return <div data-id={dataId} className={`rounded-xl bg-white shadow ${className}`}>{children}</div>;
}

export function PrimaryButton({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
    >
      {children}
    </button>
  );
}

export function GhostButton({ children, onClick }: { children: ReactNode; onClick?: () => void }) {
  return (
    <button
      onClick={onClick}
      className="rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
    >
      {children}
    </button>
  );
}

export function TableShell({ children }: { children: ReactNode }) {
  return (
    <Card className="overflow-hidden">
      <table className="w-full text-sm">{children}</table>
    </Card>
  );
}

export function TableHead({ cols }: { cols: ReactNode[] }) {
  return (
    <thead className="bg-slate-50 text-left text-slate-500">
      <tr>
        {cols.map((c, i) => (
          <th key={i} className="p-3 font-medium">
            {c}
          </th>
        ))}
      </tr>
    </thead>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex items-start justify-between">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </div>
  );
}

export function Pagination({
  currentPage,
  totalPages,
  total,
  basePath,
  noun,
}: {
  currentPage: number;
  totalPages: number;
  total: number;
  basePath: string;
  noun: string;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav className="mt-4 flex items-center justify-between">
      <p className="text-sm text-slate-500">
        {total} {noun}
      </p>
      <div className="flex gap-2">
        {currentPage > 1 && (
          <Link href={`${basePath}?page=${currentPage - 1}`}>
            <GhostButton>Précédent</GhostButton>
          </Link>
        )}
        {currentPage < totalPages && (
          <Link href={`${basePath}?page=${currentPage + 1}`}>
            <GhostButton>Suivant</GhostButton>
          </Link>
        )}
      </div>
    </nav>
  );
}
