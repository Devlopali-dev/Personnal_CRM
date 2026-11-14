'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  createQuestionnaire,
  updateQuestionnaire,
  type QuestionnaireFormState,
} from '@/app/actions/questionnaires';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const typeOptions = [
  { value: 'FREE_TEXT', label: 'Texte libre' },
  { value: 'SHORT_ANSWER', label: 'Réponse courte' },
  { value: 'SINGLE_CHOICE', label: 'Choix unique' },
  { value: 'MULTIPLE_CHOICE', label: 'Choix multiple' },
  { value: 'YES_NO', label: 'Oui / Non' },
  { value: 'RATING', label: 'Note ★' },
  { value: 'SATISFACTION_SCALE', label: 'Échelle de satisfaction' },
  { value: 'NUMERIC_SCALE', label: 'Échelle numérique' },
];

const CHOICE_TYPES = ['SINGLE_CHOICE', 'MULTIPLE_CHOICE'];

type QuestionShape = {
  id: string;
  label: string;
  type: string;
  required: boolean;
  options: unknown;
};

type QuestionnaireShape = {
  id: string;
  name: string;
  description: string | null;
  questions: QuestionShape[];
};

type QuestionRow = { label: string; type: string; required: boolean; options: string };

export function QuestionnaireForm({
  mode,
  questionnaire,
}: {
  mode: 'create' | 'edit';
  questionnaire?: QuestionnaireShape;
}) {
  const action = mode === 'create' ? createQuestionnaire : updateQuestionnaire;
  const [state, formAction, pending] = useActionState<QuestionnaireFormState, FormData>(action, {});

  const [questions, setQuestions] = useState<QuestionRow[]>(
    questionnaire && questionnaire.questions.length > 0
      ? questionnaire.questions.map((q) => ({
          label: q.label,
          type: q.type,
          required: q.required,
          options: Array.isArray(q.options) ? (q.options as string[]).join('\n') : '',
        }))
      : [{ label: '', type: 'FREE_TEXT', required: false, options: '' }],
  );

  const update = (i: number, key: keyof QuestionRow, value: string | boolean) =>
    setQuestions((prev) => prev.map((q, idx) => (idx === i ? { ...q, [key]: value } : q)));

  const addQuestion = () =>
    setQuestions((prev) => [...prev, { label: '', type: 'FREE_TEXT', required: false, options: '' }]);

  const removeQuestion = (i: number) =>
    setQuestions((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev));

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {questionnaire && <input type="hidden" name="id" value={questionnaire.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}
      {e('questions') && <p className={errorClasses}>{e('questions')![0]}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="name" className={labelClasses}>
            Nom
          </label>
          <input
            id="name"
            name="name"
            className={fieldClasses}
            defaultValue={questionnaire?.name ?? ''}
            placeholder="Ex. Satisfaction à chaud"
            required
          />
          {e('name') && <p className={errorClasses}>{e('name')![0]}</p>}
        </div>
        <div>
          <label htmlFor="description" className={labelClasses}>
            Description
          </label>
          <input
            id="description"
            name="description"
            className={fieldClasses}
            defaultValue={questionnaire?.description ?? ''}
          />
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className={labelClasses}>Questions</span>
          <button
            type="button"
            onClick={addQuestion}
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            + Ajouter une question
          </button>
        </div>
        <div className="space-y-3">
          {questions.map((question, i) => {
            const isChoice = CHOICE_TYPES.includes(question.type);
            return (
              <div key={i} className="rounded-lg border border-slate-200 p-3">
                <div className="grid grid-cols-[1fr_200px_36px] items-start gap-2">
                  <div>
                    <input
                      name="questionLabel"
                      className={fieldClasses}
                      placeholder={`Question ${i + 1}`}
                      value={question.label}
                      onChange={(ev) => update(i, 'label', ev.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <select
                      name="questionType"
                      className={fieldClasses}
                      value={question.type}
                      onChange={(ev) => update(i, 'type', ev.target.value)}
                    >
                      {typeOptions.map((o) => (
                        <option key={o.value} value={o.value}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <label
                    className="flex h-full items-center justify-center text-sm text-slate-500"
                    title="Obligatoire"
                  >
                    <input
                      type="checkbox"
                      name="questionRequired"
                      checked={question.required}
                      onChange={(ev) => update(i, 'required', ev.target.checked)}
                      className="h-4 w-4 accent-blue-600"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => removeQuestion(i)}
                    disabled={questions.length === 1}
                    className="text-slate-400 hover:text-red-600 disabled:opacity-40"
                    aria-label="Supprimer la question"
                  >
                    ✕
                  </button>
                </div>
                {isChoice && (
                  <textarea
                    name="questionOptions"
                    className={`${fieldClasses} mt-2`}
                    rows={2}
                    placeholder="Options (une par ligne)"
                    value={question.options}
                    onChange={(ev) => update(i, 'options', ev.target.value)}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending
            ? 'Enregistrement…'
            : mode === 'create'
              ? 'Créer le questionnaire'
              : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/questionnaires">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
