'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createTemplate, updateTemplate, type EmailTemplateFormState } from '@/app/actions/emails';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

type TemplateShape = {
  id: string;
  name: string;
  subject: string;
  body: string;
  variables: unknown;
};

function variablesText(template: TemplateShape | undefined): string {
  if (!template?.variables || !Array.isArray(template.variables)) return '';
  return template.variables.join('\n');
}

export function EmailTemplateForm({
  mode,
  template,
}: {
  mode: 'create' | 'edit';
  template?: TemplateShape;
}) {
  const action = mode === 'create' ? createTemplate : updateTemplate;
  const [state, formAction, pending] = useActionState<EmailTemplateFormState, FormData>(action, {});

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
            placeholder="Ex. Envoi de la convocation"
            required
          />
          {e('name') && <p className={errorClasses}>{e('name')![0]}</p>}
        </div>
        <div>
          <label htmlFor="subject" className={labelClasses}>
            Objet
          </label>
          <input
            id="subject"
            name="subject"
            className={fieldClasses}
            defaultValue={template?.subject ?? ''}
            placeholder="Ex. Convocation de formation"
            required
          />
          {e('subject') && <p className={errorClasses}>{e('subject')![0]}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="body" className={labelClasses}>
          Corps de l&apos;email
        </label>
        <textarea
          id="body"
          name="body"
          className={fieldClasses}
          rows={8}
          defaultValue={template?.body ?? ''}
          placeholder={'Bonjour {{prenom}},\n\nVotre session de formation commence le…'}
          required
        />
        {e('body') && <p className={errorClasses}>{e('body')![0]}</p>}
      </div>

      <div>
        <label htmlFor="variables" className={labelClasses}>
          Variables disponibles (une par ligne, optionnel)
        </label>
        <textarea
          id="variables"
          name="variables"
          className={fieldClasses}
          rows={3}
          defaultValue={variablesText(template)}
          placeholder={'{{prenom}}\n{{nom}}\n{{email}}'}
        />
        <p className="mt-1 text-xs text-slate-500">
          Utilisables dans l&apos;objet et le corps avec la syntaxe {'{{variable}}'}.
        </p>
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending
            ? 'Enregistrement…'
            : mode === 'create'
              ? 'Créer le modèle'
              : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/emails">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
