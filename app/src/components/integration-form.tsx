'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import {
  createIntegration,
  updateIntegration,
  type IntegrationFormState,
} from '@/app/actions/automations';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

type IntegrationShape = {
  id: string;
  name: string;
  provider: string;
  isEnabled: boolean;
  config: unknown;
};

export function IntegrationForm({
  mode,
  integration,
}: {
  mode: 'create' | 'edit';
  integration?: IntegrationShape;
}) {
  const action = mode === 'create' ? createIntegration : updateIntegration;
  const [state, formAction, pending] = useActionState<IntegrationFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];
  const configJson = integration?.config != null ? JSON.stringify(integration.config, null, 2) : '';

  return (
    <form action={formAction} className="space-y-4">
      {integration && <input type="hidden" name="id" value={integration.id} />}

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
            defaultValue={integration?.name ?? ''}
            placeholder="Ex. Boutique principale"
            required
          />
          {e('name') && <p className={errorClasses}>{e('name')![0]}</p>}
        </div>
        <div>
          <label htmlFor="provider" className={labelClasses}>
            Connecteur
          </label>
          <input
            id="provider"
            name="provider"
            className={fieldClasses}
            defaultValue={integration?.provider ?? ''}
            placeholder="Ex. ThriveCart, Resend, Documenso, n8n"
            required
          />
          {e('provider') && <p className={errorClasses}>{e('provider')![0]}</p>}
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
        <input
          type="checkbox"
          name="isEnabled"
          className="h-4 w-4 rounded border-slate-300 text-blue-600"
          defaultChecked={integration?.isEnabled ?? true}
        />
        Intégration activée
      </label>

      <div>
        <label htmlFor="config" className={labelClasses}>
          Configuration (JSON, optionnel)
        </label>
        <textarea
          id="config"
          name="config"
          rows={6}
          className={`${fieldClasses} font-mono`}
          defaultValue={configJson}
          placeholder='{&#10;  "apiKey": "…",&#10;  "webhookSecret": "…"&#10;}'
        />
        <p className="mt-1 text-xs text-slate-500">Objet JSON, une clé/valeur par ligne.</p>
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending
            ? 'Enregistrement…'
            : mode === 'create'
              ? 'Créer l’intégration'
              : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/automations">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
