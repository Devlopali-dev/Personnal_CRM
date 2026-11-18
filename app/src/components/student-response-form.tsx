'use client';

import { useEffect, useRef } from 'react';
import { useActionState } from 'react';
import {
  submitQuestionnaireResponse,
  markResponseViewed,
  type QuestionnaireResponseFormState,
} from '@/app/actions/questionnaire-responses';

type ResponseQuestion = {
  id: string;
  type: string;
  label: string;
  required: boolean;
  options: unknown;
};

const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';

const typeLabels: Record<string, string> = {
  FREE_TEXT: 'Texte libre',
  SHORT_ANSWER: 'Réponse courte',
  SINGLE_CHOICE: 'Choix unique',
  MULTIPLE_CHOICE: 'Choix multiple',
  YES_NO: 'Oui / Non',
  RATING: 'Note ★',
  SATISFACTION_SCALE: 'Échelle de satisfaction',
  NUMERIC_SCALE: 'Échelle numérique',
};

function getOptions(question: ResponseQuestion): string[] {
  if (Array.isArray(question.options)) return question.options as string[];
  return [];
}

function QuestionInput({
  question,
  error,
}: {
  question: ResponseQuestion;
  error?: string;
}) {
  const field = `answer_${question.id}`;
  const options = getOptions(question);

  const render = () => {
    switch (question.type) {
      case 'FREE_TEXT':
        return <textarea name={field} rows={3} className={fieldClasses} />;
      case 'SHORT_ANSWER':
        return <input type="text" name={field} className={fieldClasses} />;
      case 'SINGLE_CHOICE':
        return (
          <div className="space-y-1.5">
            {options.map((opt) => (
              <label key={opt} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="radio" name={field} value={opt} className="accent-blue-600" />
                {opt}
              </label>
            ))}
          </div>
        );
      case 'MULTIPLE_CHOICE':
        return (
          <div className="space-y-1.5">
            {options.map((opt) => (
              <label key={opt} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" name={field} value={opt} className="accent-blue-600" />
                {opt}
              </label>
            ))}
          </div>
        );
      case 'YES_NO':
        return (
          <div className="flex gap-4">
            {['Oui', 'Non'].map((opt) => (
              <label key={opt} className="flex items-center gap-2 text-sm text-slate-700">
                <input type="radio" name={field} value={opt} className="accent-blue-600" />
                {opt}
              </label>
            ))}
          </div>
        );
      case 'RATING':
        return (
          <div className="flex items-center gap-3">
            {[1, 2, 3, 4, 5].map((n) => (
              <label
                key={n}
                className="flex flex-col items-center gap-1 text-sm text-slate-700"
              >
                <input type="radio" name={field} value={String(n)} className="accent-blue-600" />
                <span className="text-xs">{n}</span>
              </label>
            ))}
          </div>
        );
      case 'SATISFACTION_SCALE':
        return (
          <div className="flex flex-wrap items-center gap-3">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
              <label
                key={n}
                className="flex flex-col items-center gap-1 text-sm text-slate-700"
              >
                <input type="radio" name={field} value={String(n)} className="accent-blue-600" />
                <span className="text-xs">{n}</span>
              </label>
            ))}
          </div>
        );
      case 'NUMERIC_SCALE':
        return <input type="number" name={field} min={0} className={fieldClasses} />;
      default:
        return <input type="text" name={field} className={fieldClasses} />;
    }
  };

  return (
    <div>
      <label className={labelClasses}>
        {question.label}
        {question.required && <span className="ml-1 text-red-500">*</span>}
        <span className="ml-2 text-xs font-normal text-slate-400">
          {typeLabels[question.type] ?? question.type}
        </span>
      </label>
      {render()}
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}

export function StudentResponseForm({
  token,
  questionnaireName,
  studentName,
  completed,
  questions,
}: {
  token: string;
  questionnaireName: string;
  studentName: string;
  completed: boolean;
  questions: ResponseQuestion[];
}) {
  const [state, formAction, pending] = useActionState<
    QuestionnaireResponseFormState,
    FormData
  >(submitQuestionnaireResponse, {});
  const markedRef = useRef(false);

  useEffect(() => {
    if (markedRef.current) return;
    markedRef.current = true;
    void markResponseViewed(token);
  }, [token]);

  if (state.ok) {
    return (
      <div className="rounded-xl bg-white p-8 text-center shadow">
        <h1 className="text-xl font-bold text-slate-900">Merci !</h1>
        <p className="mt-2 text-sm text-slate-600">
          Votre réponse a bien été enregistrée.
        </p>
      </div>
    );
  }

  if (completed) {
    return (
      <div className="rounded-xl bg-white p-8 text-center shadow">
        <h1 className="text-xl font-bold text-slate-900">{questionnaireName}</h1>
        <p className="mt-2 text-sm text-slate-600">
          Vous avez déjà répondu à ce questionnaire. Merci !
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white p-6 shadow">
      <h1 className="text-xl font-bold text-slate-900">{questionnaireName}</h1>
      <p className="mt-1 text-sm text-slate-500">Répondant : {studentName}</p>

      <form action={formAction} className="mt-6 space-y-5">
        <input type="hidden" name="token" value={token} />
        {state.formError && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {state.formError}
          </p>
        )}
        {questions.map((question) => (
          <QuestionInput
            key={question.id}
            question={question}
            error={state.errors?.[`answer_${question.id}`]?.[0]}
          />
        ))}
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {pending ? 'Envoi…' : 'Envoyer mes réponses'}
        </button>
      </form>
    </div>
  );
}
