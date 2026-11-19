'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createSurvey, updateSurvey, type SurveyFormState } from '@/app/actions/surveys';
import { SURVEY_TRIGGER_LABELS, SURVEY_TRIGGERS } from '@/lib/survey-triggers';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

type SurveyShape = {
  id: string;
  trainingId: string;
  questionnaireId: string;
  trigger: string;
};

export function SurveyForm({
  mode,
  survey,
  trainings,
  questionnaires,
}: {
  mode: 'create' | 'edit';
  survey?: SurveyShape;
  trainings: { id: string; name: string; reference: string }[];
  questionnaires: { id: string; name: string }[];
}) {
  const action = mode === 'create' ? createSurvey : updateSurvey;
  const [state, formAction, pending] = useActionState<SurveyFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {survey && <input type="hidden" name="id" value={survey.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div>
        <label htmlFor="trainingId" className={labelClasses}>
          Formation
        </label>
        <select
          id="trainingId"
          name="trainingId"
          className={fieldClasses}
          defaultValue={survey?.trainingId ?? ''}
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
        <label htmlFor="questionnaireId" className={labelClasses}>
          Questionnaire
        </label>
        <select
          id="questionnaireId"
          name="questionnaireId"
          className={fieldClasses}
          defaultValue={survey?.questionnaireId ?? ''}
          required
        >
          <option value="" disabled>
            Sélectionner un questionnaire
          </option>
          {questionnaires.map((q) => (
            <option key={q.id} value={q.id}>
              {q.name}
            </option>
          ))}
        </select>
        {e('questionnaireId') && <p className={errorClasses}>{e('questionnaireId')![0]}</p>}
      </div>

      <div>
        <label htmlFor="trigger" className={labelClasses}>
          Déclencheur
        </label>
        <select
          id="trigger"
          name="trigger"
          className={fieldClasses}
          defaultValue={survey?.trigger ?? ''}
          required
        >
          <option value="" disabled>
            Sélectionner un déclencheur
          </option>
          {SURVEY_TRIGGERS.map((t) => (
            <option key={t} value={t}>
              {SURVEY_TRIGGER_LABELS[t]}
            </option>
          ))}
        </select>
        {e('trigger') && <p className={errorClasses}>{e('trigger')![0]}</p>}
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Associer le questionnaire' : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/surveys">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
