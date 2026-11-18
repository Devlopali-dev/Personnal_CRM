'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createFunder, updateFunder, type FunderFormState } from '@/app/actions/funders';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const typeLabels: Record<string, string> = {
  CPF: 'CPF',
  OPCO: 'OPCO',
  COMPANY: 'Entreprise',
  PRIVATE: 'Privé',
};

type FunderShape = {
  id: string;
  name: string;
  type: string;
  reference: string | null;
};

export function FunderForm({
  mode,
  funder,
}: {
  mode: 'create' | 'edit';
  funder?: FunderShape;
}) {
  const action = mode === 'create' ? createFunder : updateFunder;
  const [state, formAction, pending] = useActionState<FunderFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {funder && <input type="hidden" name="id" value={funder.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="name" className={labelClasses}>
            Nom
          </label>
          <input
            id="name"
            name="name"
            className={fieldClasses}
            defaultValue={funder?.name ?? ''}
            placeholder="Ex. OPCO Éco Formation"
            required
          />
          {e('name') && <p className={errorClasses}>{e('name')![0]}</p>}
        </div>
        <div>
          <label htmlFor="type" className={labelClasses}>
            Type
          </label>
          <select
            id="type"
            name="type"
            className={fieldClasses}
            defaultValue={funder?.type ?? 'OPCO'}
          >
            {Object.entries(typeLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="reference" className={labelClasses}>
          Référence
        </label>
        <input
          id="reference"
          name="reference"
          className={fieldClasses}
          defaultValue={funder?.reference ?? ''}
          placeholder="Ex. Convention n° 2026-0042"
        />
        {e('reference') && <p className={errorClasses}>{e('reference')![0]}</p>}
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Créer l’organisme' : 'Enregistrer'}
        </PrimaryButton>
        <Link href={funder ? `/funders/${funder.id}` : '/funders'}>
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
