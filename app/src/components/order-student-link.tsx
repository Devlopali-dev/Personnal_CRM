'use client';

import { useActionState, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { searchStudents, linkOrderStudent, type LinkOrderFormState } from '@/app/actions/thrivecart';
import { GhostButton, PrimaryButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';

export function OrderStudentLink({ orderId }: { orderId: string }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Array<{ id: string; firstName: string; lastName: string; email: string | null }>>([]);
  const [searching, startTransition] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

  const runSearch = (q: string) => {
    setQuery(q);
    startTransition(async () => {
      if (!q.trim()) {
        setResults([]);
        return;
      }
      setResults(await searchStudents(q));
    });
  };

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => runSearch(e.target.value)}
          placeholder="Prénom, nom ou email…"
          className={fieldClasses}
        />
        <GhostButton onClick={() => inputRef.current?.focus()}>Rechercher</GhostButton>
      </div>

      {searching && <p className="text-sm text-slate-500">Recherche…</p>}

      {!searching && results.length === 0 && query.trim() !== '' && (
        <p className="text-sm text-slate-500">
          Aucun étudiant trouvé. Créez la fiche élève ci-dessous si personne ne correspond.
        </p>
      )}

      {!searching &&
        results.map((s) => (
          <div
            key={s.id}
            className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2"
          >
            <div className="text-sm">
              <Link href={`/students/${s.id}`} className="font-medium text-blue-600 hover:underline">
                {s.lastName} {s.firstName}
              </Link>
              <span className="ml-2 text-slate-500">{s.email}</span>
            </div>
            <LinkOrderForm orderId={orderId} studentId={s.id} />
          </div>
        ))}
    </div>
  );
}

function LinkOrderForm({ orderId, studentId }: { orderId: string; studentId: string }) {
  const [state, formAction, pending] = useActionState<LinkOrderFormState, FormData>(
    linkOrderStudent,
    {},
  );

  return (
    <form action={formAction} className="flex items-center gap-2">
      <input type="hidden" name="orderId" value={orderId} />
      <input type="hidden" name="studentId" value={studentId} />
      {state.formError && <span className="text-xs text-red-600">{state.formError}</span>}
      <PrimaryButton>{pending ? '…' : 'Lier'}</PrimaryButton>
    </form>
  );
}
