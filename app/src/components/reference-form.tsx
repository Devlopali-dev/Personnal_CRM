'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import {
  createReference,
  updateReference,
  type ReferenceFormState,
} from '@/app/actions/communications';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const typeOptions = [
  { value: 'PRIVATE_MESSAGE', label: 'Message privé' },
  { value: 'STUDENT_CHANNEL', label: 'Canal étudiant' },
  { value: 'TRAINING_CHANNEL', label: 'Canal formation' },
  { value: 'SESSION_CHANNEL', label: 'Canal session' },
];

export type LinkableOptions = {
  students: { id: string; label: string }[];
  trainings: { id: string; label: string }[];
  sessions: { id: string; label: string }[];
  enrollments: { id: string; label: string }[];
};

type ReferenceShape = {
  id: string;
  name: string;
  type: string;
  url: string;
  externalId: string | null;
  description: string | null;
  studentId?: string | null;
  trainingId?: string | null;
  sessionId?: string | null;
  enrollmentId?: string | null;
};

type LinkKind = 'student' | 'training' | 'session' | 'enrollment' | 'none';

const LINK_FIELD: Record<Exclude<LinkKind, 'none'>, { field: string; listKey: keyof LinkableOptions }> = {
  student: { field: 'studentId', listKey: 'students' },
  training: { field: 'trainingId', listKey: 'trainings' },
  session: { field: 'sessionId', listKey: 'sessions' },
  enrollment: { field: 'enrollmentId', listKey: 'enrollments' },
};

function initialKind(ref: ReferenceShape | undefined): LinkKind {
  if (ref?.studentId) return 'student';
  if (ref?.trainingId) return 'training';
  if (ref?.sessionId) return 'session';
  if (ref?.enrollmentId) return 'enrollment';
  return 'none';
}

export function ReferenceForm({
  mode,
  reference,
  options,
}: {
  mode: 'create' | 'edit';
  reference?: ReferenceShape;
  options: LinkableOptions;
}) {
  const action = mode === 'create' ? createReference : updateReference;
  const [state, formAction, pending] = useActionState<ReferenceFormState, FormData>(action, {});

  const [kind, setKind] = useState<LinkKind>(initialKind(reference));

  const e = (name: string) => state.errors?.[name];
  const linkSpec = kind !== 'none' ? LINK_FIELD[kind] : null;
  const currentValue =
    reference && linkSpec ? (reference[linkSpec.field as keyof ReferenceShape] as string | null | undefined) ?? '' : '';

  return (
    <form action={formAction} className="space-y-4">
      {reference && <input type="hidden" name="id" value={reference.id} />}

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
            defaultValue={reference?.name ?? ''}
            placeholder="Ex. #etudiant-marie-dupont"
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
            defaultValue={reference?.type ?? 'STUDENT_CHANNEL'}
          >
            {typeOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {e('type') && <p className={errorClasses}>{e('type')![0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="url" className={labelClasses}>
            URL Mattermost
          </label>
          <input
            id="url"
            name="url"
            type="url"
            className={fieldClasses}
            defaultValue={reference?.url ?? ''}
            placeholder="https://mattermost.exemple.fr/..."
            required
          />
          {e('url') && <p className={errorClasses}>{e('url')![0]}</p>}
        </div>
        <div>
          <label htmlFor="externalId" className={labelClasses}>
            ID externe (optionnel)
          </label>
          <input
            id="externalId"
            name="externalId"
            className={fieldClasses}
            defaultValue={reference?.externalId ?? ''}
          />
        </div>
      </div>

      <div>
        <label htmlFor="description" className={labelClasses}>
          Description (optionnel)
        </label>
        <textarea
          id="description"
          name="description"
          className={fieldClasses}
          rows={2}
          defaultValue={reference?.description ?? ''}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="linkKind" className={labelClasses}>
            Lié à
          </label>
          <select
            id="linkKind"
            className={fieldClasses}
            value={kind}
            onChange={(ev) => setKind(ev.target.value as LinkKind)}
          >
            <option value="none">— Aucun —</option>
            <option value="student">Étudiant</option>
            <option value="training">Formation</option>
            <option value="session">Session</option>
            <option value="enrollment">Inscription</option>
          </select>
        </div>
        {linkSpec && (
          <div>
            <label htmlFor={linkSpec.field} className={labelClasses}>
              {kind === 'student'
                ? 'Étudiant'
                : kind === 'training'
                  ? 'Formation'
                  : kind === 'session'
                    ? 'Session'
                    : 'Inscription'}
            </label>
            <select
              id={linkSpec.field}
              name={linkSpec.field}
              className={fieldClasses}
              defaultValue={currentValue}
            >
              <option value="" disabled>
                Choisir…
              </option>
              {options[linkSpec.listKey].map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
            {e(linkSpec.field) && <p className={errorClasses}>{e(linkSpec.field)![0]}</p>}
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending
            ? 'Enregistrement…'
            : mode === 'create'
              ? 'Créer la référence'
              : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/communications">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
