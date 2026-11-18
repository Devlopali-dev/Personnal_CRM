'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import {
  addWaitlistEntry,
  updateWaitlistEntry,
  type WaitlistFormState,
} from '@/app/actions/waitlists';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const statusOptions = [
  { value: 'WAITING', label: 'En attente' },
  { value: 'OFFERED', label: 'Proposée' },
  { value: 'ACCEPTED', label: 'Acceptée' },
  { value: 'DECLINED', label: 'Refusée' },
  { value: 'CANCELLED', label: 'Annulée' },
];

type EntryShape = {
  id: string;
  sessionId: string;
  studentId: string;
  position: number;
  status: string;
};

export function WaitlistForm({
  mode,
  entry,
  students,
  sessions,
}: {
  mode: 'create' | 'edit';
  entry?: EntryShape;
  students: { id: string; lastName: string; firstName: string }[];
  sessions: { id: string; name: string | null; startDate: Date }[];
}) {
  const action = mode === 'create' ? addWaitlistEntry : updateWaitlistEntry;
  const [state, formAction, pending] = useActionState<WaitlistFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {entry && <input type="hidden" name="id" value={entry.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="sessionId" className={labelClasses}>
            Session
          </label>
          <select
            id="sessionId"
            name="sessionId"
            className={fieldClasses}
            defaultValue={entry?.sessionId ?? ''}
            required
          >
            <option value="" disabled>
              Sélectionner une session
            </option>
            {sessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name ?? s.startDate.toLocaleDateString('fr-FR')}
              </option>
            ))}
          </select>
          {e('sessionId') && <p className={errorClasses}>{e('sessionId')![0]}</p>}
        </div>
        <div>
          <label htmlFor="studentId" className={labelClasses}>
            Étudiant
          </label>
          <select
            id="studentId"
            name="studentId"
            className={fieldClasses}
            defaultValue={entry?.studentId ?? ''}
            required
          >
            <option value="" disabled>
              Sélectionner un étudiant
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.lastName} {s.firstName}
              </option>
            ))}
          </select>
          {e('studentId') && <p className={errorClasses}>{e('studentId')![0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="position" className={labelClasses}>
            Position
          </label>
          <input
            id="position"
            name="position"
            type="number"
            min={1}
            className={fieldClasses}
            defaultValue={entry?.position ?? ''}
            disabled={mode === 'create'}
            placeholder={mode === 'create' ? 'Automatique' : '1'}
          />
          {e('position') && <p className={errorClasses}>{e('position')![0]}</p>}
        </div>
        <div>
          <label htmlFor="status" className={labelClasses}>
            Statut
          </label>
          <select
            id="status"
            name="status"
            className={fieldClasses}
            defaultValue={entry?.status ?? 'WAITING'}
          >
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Ajouter à la liste' : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/waitlists">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
