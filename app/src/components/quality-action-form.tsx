'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createAction, updateAction, type QualityFormState } from '@/app/actions/quality';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const categoryOptions = [
  { value: 'DIFFICULTY', label: 'Difficulté' },
  { value: 'COMPLAINT', label: 'Réclamation' },
  { value: 'CORRECTIVE_ACTION', label: 'Corrective' },
];

const statusOptions = [
  { value: 'OPEN', label: '☐ Ouvert' },
  { value: 'IN_PROGRESS', label: '🔄 En cours' },
  { value: 'DONE', label: '✓ Terminé' },
  { value: 'CANCELLED', label: 'Annulé' },
];

type ActionShape = {
  id: string;
  title: string;
  description: string | null;
  category: string;
  status: string;
  dueDate: Date | null;
  evidenceNote: string | null;
  linkedEntityType: string | null;
  linkedEntityId: string | null;
};

const toDateInput = (d: Date | null | undefined) =>
  d ? new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10) : '';

export function QualityActionForm({
  mode,
  action,
}: {
  mode: 'create' | 'edit';
  action?: ActionShape;
}) {
  const formAction = mode === 'create' ? createAction : updateAction;
  const [state, actionFn, pending] = useActionState<QualityFormState, FormData>(formAction, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={actionFn} className="space-y-4">
      {action && <input type="hidden" name="id" value={action.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="title" className={labelClasses}>
            Titre
          </label>
          <input
            id="title"
            name="title"
            className={fieldClasses}
            defaultValue={action?.title ?? ''}
            placeholder="Ex. Revoir le support module X"
            required
          />
          {e('title') && <p className={errorClasses}>{e('title')![0]}</p>}
        </div>
        <div>
          <label htmlFor="category" className={labelClasses}>
            Catégorie
          </label>
          <select
            id="category"
            name="category"
            className={fieldClasses}
            defaultValue={action?.category ?? 'DIFFICULTY'}
          >
            {categoryOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {e('category') && <p className={errorClasses}>{e('category')![0]}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="description" className={labelClasses}>
          Description
        </label>
        <textarea
          id="description"
          name="description"
          rows={3}
          className={fieldClasses}
          defaultValue={action?.description ?? ''}
        />
        {e('description') && <p className={errorClasses}>{e('description')![0]}</p>}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="status" className={labelClasses}>
            Statut
          </label>
          <select
            id="status"
            name="status"
            className={fieldClasses}
            defaultValue={action?.status ?? 'OPEN'}
          >
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {e('status') && <p className={errorClasses}>{e('status')![0]}</p>}
        </div>
        <div>
          <label htmlFor="dueDate" className={labelClasses}>
            Échéance
          </label>
          <input
            id="dueDate"
            name="dueDate"
            type="date"
            className={fieldClasses}
            defaultValue={toDateInput(action?.dueDate)}
          />
          {e('dueDate') && <p className={errorClasses}>{e('dueDate')![0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="linkedEntityType" className={labelClasses}>
            Type d&apos;entité liée
          </label>
          <input
            id="linkedEntityType"
            name="linkedEntityType"
            className={fieldClasses}
            defaultValue={action?.linkedEntityType ?? ''}
            placeholder="Ex. session, training, student"
          />
        </div>
        <div>
          <label htmlFor="linkedEntityId" className={labelClasses}>
            ID entité liée
          </label>
          <input
            id="linkedEntityId"
            name="linkedEntityId"
            className={fieldClasses}
            defaultValue={action?.linkedEntityId ?? ''}
          />
        </div>
      </div>

      <div>
        <label htmlFor="evidenceNote" className={labelClasses}>
          Note de preuve (traçabilité Qualiopi)
        </label>
        <textarea
          id="evidenceNote"
          name="evidenceNote"
          rows={2}
          className={fieldClasses}
          defaultValue={action?.evidenceNote ?? ''}
        />
        {e('evidenceNote') && <p className={errorClasses}>{e('evidenceNote')![0]}</p>}
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending
            ? 'Enregistrement…'
            : mode === 'create'
              ? 'Créer l’action'
              : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/quality">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
