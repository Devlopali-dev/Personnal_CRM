'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createTraining, updateTraining, type TrainingFormState } from '@/app/actions/trainings';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

export function TrainingForm({
  mode,
  training,
}: {
  mode: 'create' | 'edit';
  training?: {
    id: string;
    name: string;
    reference: string;
    description: string | null;
    publicTarget: string | null;
    prerequisites: string | null;
    durationHours: number;
    priceCents: number;
    pedagogicalMethods: string | null;
    skillsTargeted: string | null;
    evaluationMethods: string | null;
    isActive: boolean;
  };
}) {
  const action = mode === 'create' ? createTraining : updateTraining;
  const [state, formAction, pending] = useActionState<TrainingFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {training && <input type="hidden" name="id" value={training.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-2">
          <label htmlFor="name" className={labelClasses}>
            Nom
          </label>
          <input
            id="name"
            name="name"
            className={fieldClasses}
            defaultValue={training?.name}
            required
          />
          {e('name') && <p className={errorClasses}>{e('name')![0]}</p>}
        </div>
        <div>
          <label htmlFor="reference" className={labelClasses}>
            Référence
          </label>
          <input
            id="reference"
            name="reference"
            className={fieldClasses}
            defaultValue={training?.reference}
            required
          />
          {e('reference') && <p className={errorClasses}>{e('reference')![0]}</p>}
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
          defaultValue={training?.description ?? ''}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="durationHours" className={labelClasses}>
            Durée (heures)
          </label>
          <input
            id="durationHours"
            name="durationHours"
            type="number"
            min={0}
            className={fieldClasses}
            defaultValue={training?.durationHours ?? 0}
          />
          {e('durationHours') && <p className={errorClasses}>{e('durationHours')![0]}</p>}
        </div>
        <div>
          <label htmlFor="priceCents" className={labelClasses}>
            Prix (€)
          </label>
          <input
            id="priceCents"
            name="priceCents"
            type="number"
            min={0}
            step="0.01"
            className={fieldClasses}
            defaultValue={training ? training.priceCents / 100 : ''}
          />
          {e('priceCents') && <p className={errorClasses}>{e('priceCents')![0]}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="publicTarget" className={labelClasses}>
          Public cible
        </label>
        <input
          id="publicTarget"
          name="publicTarget"
          className={fieldClasses}
          defaultValue={training?.publicTarget ?? ''}
        />
      </div>

      <div>
        <label htmlFor="prerequisites" className={labelClasses}>
          Prérequis
        </label>
        <input
          id="prerequisites"
          name="prerequisites"
          className={fieldClasses}
          defaultValue={training?.prerequisites ?? ''}
        />
      </div>

      <div>
        <label htmlFor="pedagogicalMethods" className={labelClasses}>
          Méthodes pédagogiques
        </label>
        <textarea
          id="pedagogicalMethods"
          name="pedagogicalMethods"
          rows={2}
          className={fieldClasses}
          defaultValue={training?.pedagogicalMethods ?? ''}
        />
      </div>

      <div>
        <label htmlFor="skillsTargeted" className={labelClasses}>
          Compétences visées
        </label>
        <textarea
          id="skillsTargeted"
          name="skillsTargeted"
          rows={2}
          className={fieldClasses}
          defaultValue={training?.skillsTargeted ?? ''}
        />
      </div>

      <div>
        <label htmlFor="evaluationMethods" className={labelClasses}>
          Méthodes d&apos;évaluation
        </label>
        <textarea
          id="evaluationMethods"
          name="evaluationMethods"
          rows={2}
          className={fieldClasses}
          defaultValue={training?.evaluationMethods ?? ''}
        />
      </div>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="checkbox"
          name="isActive"
          className="accent-blue-600"
          defaultChecked={training ? training.isActive : true}
        />
        Formation active
      </label>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Créer la formation' : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/trainings">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
