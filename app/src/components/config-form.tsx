'use client';

import { useActionState } from 'react';
import {
  saveConfigSettings,
  testConnection,
  type ConfigFormState,
} from '@/app/actions/config';
import { Badge, Card, PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const helpClasses = 'mt-1 text-xs text-slate-500';

type SettingSnapshot = {
  key: string;
  label: string;
  group: string;
  type: 'secret' | 'text' | 'url' | 'boolean';
  help?: string;
  masked: string;
  source: 'db' | 'env' | 'default' | 'none';
  configured: boolean;
};

type InfraItem = { label: string; value: string; sensitive?: boolean };

const GROUP_ORDER = ['resend', 'documenso', 'thrivecart', 'authentik'] as const;

const GROUP_META: Record<string, { title: string; description: string }> = {
  resend: {
    title: 'Emails — Resend',
    description: "Clé API, secret de webhook et expéditeur pour l'envoi d'emails transactionnels.",
  },
  documenso: {
    title: 'Signatures — Documenso',
    description: 'Token API et secret de webhook pour les signatures électroniques.',
  },
  thrivecart: {
    title: 'Paiements — ThriveCart',
    description: 'Compte, clé API et secret word pour les commandes et paiements.',
  },
  authentik: {
    title: 'SSO — Authentik',
    description: 'Connexion unique via Authentik (OIDC).',
  },
};

const SOURCE_BADGES: Record<SettingSnapshot['source'], { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  db: { label: 'Base de données', tone: 'blue' },
  env: { label: 'Environnement', tone: 'amber' },
  default: { label: 'Défaut', tone: 'slate' },
  none: { label: 'Non défini', tone: 'red' },
};

function SettingsGroupForm({ group, defs }: { group: string; defs: SettingSnapshot[] }) {
  const meta = GROUP_META[group];
  const [saveState, saveAction, savePending] = useActionState<ConfigFormState, FormData>(
    saveConfigSettings,
    {},
  );
  const [testState, testAction, testPending] = useActionState<ConfigFormState, FormData>(
    testConnection,
    {},
  );

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-start justify-between">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{meta.title}</h2>
          <p className="mt-1 text-sm text-slate-500">{meta.description}</p>
        </div>
        <form action={testAction}>
          <input type="hidden" name="provider" value={group} />
          <GhostButton>{testPending ? 'Test en cours…' : 'Tester la connexion'}</GhostButton>
        </form>
      </div>

      {testState.formError && (
        <p className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
          {testState.formError}
        </p>
      )}
      {testState.success && (
        <p className="mb-4 rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          Connexion réussie.
        </p>
      )}

      <form action={saveAction} className="space-y-4">
        {saveState.formError && (
          <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">
            {saveState.formError}
          </p>
        )}
        {saveState.success && (
          <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
            Paramètres enregistrés.
          </p>
        )}

        {defs.map((s) => {
          const source = SOURCE_BADGES[s.source];
          return (
            <div key={s.key}>
              <div className="flex items-center justify-between">
                <label htmlFor={s.key} className={labelClasses}>
                  {s.label}
                </label>
                <Badge tone={source.tone}>{source.label}</Badge>
              </div>
              {s.type === 'boolean' ? (
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="radio"
                      name={s.key}
                      value="true"
                      defaultChecked={s.masked === 'true'}
                      className="h-4 w-4 border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Oui
                  </label>
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="radio"
                      name={s.key}
                      value="false"
                      defaultChecked={s.masked !== 'true'}
                      className="h-4 w-4 border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    Non
                  </label>
                </div>
              ) : s.type === 'secret' ? (
                <input
                  id={s.key}
                  name={s.key}
                  type="password"
                  autoComplete="new-password"
                  className={fieldClasses}
                  placeholder={s.configured ? s.masked : 'Non configuré'}
                />
              ) : (
                <input
                  id={s.key}
                  name={s.key}
                  type={s.type === 'url' ? 'url' : 'text'}
                  className={fieldClasses}
                  defaultValue={s.configured ? s.masked : ''}
                />
              )}
              <div className="flex items-center justify-between gap-4">
                {s.help && <p className={helpClasses}>{s.help}</p>}
                {s.type === 'secret' && (
                  <p className="mt-1 shrink-0 text-xs text-slate-400">
                    Laisser vide pour conserver la valeur actuelle.
                  </p>
                )}
              </div>
              {saveState.errors?.[s.key] && (
                <p className="mt-1 text-xs text-red-600">{saveState.errors[s.key]![0]}</p>
              )}
            </div>
          );
        })}

        <div className="pt-2">
          <PrimaryButton>{savePending ? 'Enregistrement…' : 'Enregistrer'}</PrimaryButton>
        </div>
      </form>
    </Card>
  );
}

export function ConfigSettingsForm({
  snapshots,
  infra,
}: {
  snapshots: SettingSnapshot[];
  infra: InfraItem[];
}) {
  return (
    <div className="space-y-6">
      {GROUP_ORDER.map((group) => (
        <SettingsGroupForm
          key={group}
          group={group}
          defs={snapshots.filter((s) => s.group === group)}
        />
      ))}

      <Card className="p-6">
        <h2 className="text-lg font-semibold text-slate-900">Paramètres d&apos;infrastructure</h2>
        <p className="mt-1 text-sm text-slate-500">
          Définis via l&apos;environnement, affichés en lecture seule.
        </p>
        <dl className="mt-4 space-y-3">
          {infra.map((item) => (
            <div key={item.label} className="flex items-center justify-between gap-4">
              <dt className="text-sm font-medium text-slate-700">{item.label}</dt>
              <dd
                className="max-w-[60%] truncate font-mono text-sm text-slate-500"
                title={item.sensitive ? undefined : item.value}
              >
                {item.sensitive ? (item.value ? '••••••••' : 'Non défini') : item.value || 'Non défini'}
              </dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
