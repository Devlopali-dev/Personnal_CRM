'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createSession, updateSession, type SessionFormState } from '@/app/actions/sessions';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const statusOptions = [
  { value: 'PREPARATION', label: 'Préparation' },
  { value: 'OPEN', label: 'Ouverte' },
  { value: 'FULL', label: 'Complète' },
  { value: 'IN_PROGRESS', label: 'En cours' },
  { value: 'COMPLETED', label: 'Terminée' },
  { value: 'CANCELLED', label: 'Annulée' },
];

function toLocalInput(date: Date): string {
  const d = new Date(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function SessionForm({
  mode,
  session,
  trainings,
}: {
  mode: 'create' | 'edit';
  session?: {
    id: string;
    trainingId: string;
    name: string | null;
    startDate: Date;
    endDate: Date;
    capacity: number;
    status: string;
    notes: string | null;
  };
  trainings: { id: string; name: string; reference: string }[];
}) {
  const action = mode === 'create' ? createSession : updateSession;
  const [state, formAction, pending] = useActionState<SessionFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {session && <input type="hidden" name="id" value={session.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="trainingId" className={labelClasses}>
            Formation
          </label>
          <select
            id="trainingId"
            name="trainingId"
            className={fieldClasses}
            defaultValue={session?.trainingId ?? ''}
            required
          >
            <option value="" disabled>
              Sélectionner une formation
            </option>
            {trainings.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.reference})
              </option>
            ))}
          </select>
          {e('trainingId') && <p className={errorClasses}>{e('trainingId')![0]}</p>}
        </div>
        <div>
          <label htmlFor="name" className={labelClasses}>
            Nom
          </label>
          <input
            id="name"
            name="name"
            className={fieldClasses}
            defaultValue={session?.name ?? ''}
            placeholder="Ex. Session Mars 2026"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="startDate" className={labelClasses}>
            Début
          </label>
          <input
            id="startDate"
            name="startDate"
            type="datetime-local"
            className={fieldClasses}
            defaultValue={session ? toLocalInput(session.startDate) : ''}
            required
          />
          {e('startDate') && <p className={errorClasses}>{e('startDate')![0]}</p>}
        </div>
        <div>
          <label htmlFor="endDate" className={labelClasses}>
            Fin
          </label>
          <input
            id="endDate"
            name="endDate"
            type="datetime-local"
            className={fieldClasses}
            defaultValue={session ? toLocalInput(session.endDate) : ''}
            required
          />
          {e('endDate') && <p className={errorClasses}>{e('endDate')![0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="capacity" className={labelClasses}>
            Capacité
          </label>
          <input
            id="capacity"
            name="capacity"
            type="number"
            min={1}
            className={fieldClasses}
            defaultValue={session?.capacity ?? 12}
            required
          />
          {e('capacity') && <p className={errorClasses}>{e('capacity')![0]}</p>}
        </div>
        <div>
          <label htmlFor="status" className={labelClasses}>
            Statut
          </label>
          <select
            id="status"
            name="status"
            className={fieldClasses}
            defaultValue={session?.status ?? 'PREPARATION'}
          >
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="notes" className={labelClasses}>
          Notes
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          className={fieldClasses}
          defaultValue={session?.notes ?? ''}
        />
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Créer la session' : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/sessions">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
