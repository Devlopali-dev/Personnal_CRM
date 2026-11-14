'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createTemplate, updateTemplate, type TemplateFormState } from '@/app/actions/documents';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const typeOptions = [
  { value: 'CONVENTION', label: 'Convention' },
  { value: 'CONTRACT', label: 'Contrat' },
  { value: 'CONVOCATION', label: 'Convocation' },
  { value: 'PROGRAM', label: 'Programme' },
  { value: 'ATTENDANCE_SHEET', label: 'Feuille de présence' },
  { value: 'CERTIFICATE', label: 'Attestation' },
  { value: 'COMPLETION_CERTIFICATE', label: 'Certificat de réalisation' },
];

type TemplateShape = {
  id: string;
  name: string;
  type: string;
  body: string;
  variables: unknown;
};

export function TemplateForm({
  mode,
  template,
}: {
  mode: 'create' | 'edit';
  template?: TemplateShape;
}) {
  const action = mode === 'create' ? createTemplate : updateTemplate;
  const [state, formAction, pending] = useActionState<TemplateFormState, FormData>(action, {});

  const variablesText = Array.isArray(template?.variables)
    ? (template!.variables as string[]).join('\n')
    : '';

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {template && <input type="hidden" name="id" value={template.id} />}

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
            defaultValue={template?.name ?? ''}
            placeholder="Ex. Convention de formation"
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
            defaultValue={template?.type ?? 'CONVENTION'}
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

      <div>
        <label htmlFor="body" className={labelClasses}>
          Contenu
        </label>
        <textarea
          id="body"
          name="body"
          className={`${fieldClasses} font-mono`}
          rows={10}
          defaultValue={template?.body ?? ''}
          placeholder={'Utilisez {{nom}}, {{prenom}}, {{formation}}… pour les variables.'}
          required
        />
        {e('body') && <p className={errorClasses}>{e('body')![0]}</p>}
        <p className="mt-1 text-xs text-slate-500">
          Placeholders : entrez les noms entre double accolades, ex. {'{{nom}}'}.
        </p>
      </div>

      <div>
        <label htmlFor="variables" className={labelClasses}>
          Variables (une par ligne)
        </label>
        <textarea
          id="variables"
          name="variables"
          className={fieldClasses}
          rows={3}
          defaultValue={variablesText}
          placeholder={'nom\nprenom\nformation'}
        />
        {e('variables') && <p className={errorClasses}>{e('variables')![0]}</p>}
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending
            ? 'Enregistrement…'
            : mode === 'create'
              ? 'Créer le modèle'
              : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/documents/templates">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
