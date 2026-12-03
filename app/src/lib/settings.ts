import 'server-only';
import { prisma } from '@/lib/db';
import { decryptSecret, encryptSecret } from '@/lib/secrets';

export type SettingType = 'secret' | 'text' | 'url' | 'boolean';

export type SettingGroupId = 'resend' | 'documenso' | 'thrivecart' | 'authentik';

export type SettingDef = {
  key: string;
  envName: string;
  label: string;
  group: SettingGroupId;
  type: SettingType;
  help?: string;
  default?: string;
};

export const SETTING_GROUPS: Record<
  SettingGroupId,
  { title: string; description: string }
> = {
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

export const SETTING_DEFS: SettingDef[] = [
  {
    key: 'RESEND_API_KEY',
    envName: 'RESEND_API_KEY',
    label: 'Clé API Resend',
    group: 'resend',
    type: 'secret',
    help: 'Tableau de bord Resend → API Keys.',
  },
  {
    key: 'RESEND_WEBHOOK_SECRET',
    envName: 'RESEND_WEBHOOK_SECRET',
    label: 'Secret webhook Resend',
    group: 'resend',
    type: 'secret',
    help: 'Défini dans Resend → Webhooks. URL : /api/webhooks/resend.',
  },
  {
    key: 'EMAIL_FROM',
    envName: 'EMAIL_FROM',
    label: 'Expéditeur des emails',
    group: 'resend',
    type: 'text',
    default: 'ERP Formation <onboarding@resend.dev>',
    help: 'Doit provenir d’un domaine vérifié chez Resend.',
  },
  {
    key: 'DOCUMENSO_API_URL',
    envName: 'DOCUMENSO_API_URL',
    label: 'URL API Documenso',
    group: 'documenso',
    type: 'url',
    default: 'https://app.documenso.com/api/v2',
  },
  {
    key: 'DOCUMENSO_API_TOKEN',
    envName: 'DOCUMENSO_API_TOKEN',
    label: 'Token API Documenso',
    group: 'documenso',
    type: 'secret',
    help: 'Documenso → Settings → API Tokens.',
  },
  {
    key: 'DOCUMENSO_WEBHOOK_SECRET',
    envName: 'DOCUMENSO_WEBHOOK_SECRET',
    label: 'Secret webhook Documenso',
    group: 'documenso',
    type: 'secret',
    help: 'Documenso → Webhooks. URL : /api/webhooks/documenso.',
  },
  {
    key: 'THRIVECART_ACCOUNT_ID',
    envName: 'THRIVECART_ACCOUNT_ID',
    label: 'Identifiant de compte ThriveCart',
    group: 'thrivecart',
    type: 'text',
    help: 'Présent dans l’URL du tableau de bord (app.thrivecart.com/<id>/…).',
  },
  {
    key: 'THRIVECART_API_KEY',
    envName: 'THRIVECART_API_KEY',
    label: 'Clé API ThriveCart',
    group: 'thrivecart',
    type: 'secret',
    help: 'ThriveCart → Settings → API keys.',
  },
  {
    key: 'THRIVECART_WEBHOOK_SECRET',
    envName: 'THRIVECART_WEBHOOK_SECRET',
    label: 'Secret word ThriveCart',
    group: 'thrivecart',
    type: 'secret',
    help: 'ThriveCart → Settings → Webhooks. URL : /api/webhooks/thrivecart.',
  },
  {
    key: 'AUTHENTIK_ENABLED',
    envName: 'AUTHENTIK_ENABLED',
    label: 'Activer Authentik',
    group: 'authentik',
    type: 'boolean',
    default: 'false',
    help: 'Active la connexion SSO via Authentik.',
  },
  {
    key: 'AUTHENTIK_ISSUER',
    envName: 'AUTHENTIK_ISSUER',
    label: 'Issuer Authentik',
    group: 'authentik',
    type: 'url',
    help: 'URL de base d’Authentik (ex. https://auth.exemple.fr).',
  },
  {
    key: 'AUTHENTIK_CLIENT_ID',
    envName: 'AUTHENTIK_CLIENT_ID',
    label: 'Client ID OIDC',
    group: 'authentik',
    type: 'text',
    help: 'Authentik → Applications → provider OIDC → Client ID.',
  },
  {
    key: 'AUTHENTIK_CLIENT_SECRET',
    envName: 'AUTHENTIK_CLIENT_SECRET',
    label: 'Client Secret OIDC',
    group: 'authentik',
    type: 'secret',
    help: 'Authentik → Applications → provider OIDC → Client Secret.',
  },
  {
    key: 'AUTHENTIK_REDIRECT_URI',
    envName: 'AUTHENTIK_REDIRECT_URI',
    label: 'URI de redirection',
    group: 'authentik',
    type: 'url',
    help: 'Défini dans Authentik. Défaut : {APP_URL}/api/auth/authentik/callback.',
  },
];

const TTL_MS = 5_000;

type CachedValue = { value: string; source: 'db' | 'env' | 'default' | 'none'; expiresAt: number };

// Cache mémoire partagé entre app et worker (chaque process a le sien).
const cache = new Map<string, CachedValue>();

function byKey(key: string): SettingDef | undefined {
  return SETTING_DEFS.find((d) => d.key === key);
}

function envOrDefault(def: SettingDef): string {
  const env = process.env[def.envName];
  if (env && env.trim() !== '') return env;
  return def.default ?? '';
}

async function dbValue(def: SettingDef): Promise<string> {
  const row = await prisma.appSetting.findUnique({ where: { key: def.key } });
  if (!row) return '';
  return def.type === 'secret' ? decryptSecret(row.value) : row.value;
}

function maskSecret(value: string): string {
  if (!value) return '';
  return value.length > 4 ? `••••${value.slice(-4)}` : '••••';
}

// Résout une valeur : base (écrase l'env) → environnement → défaut → ''.
export async function getSetting(key: string): Promise<string> {
  const def = byKey(key);
  if (!def) {
    return process.env[key] ?? '';
  }

  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  let resolved: CachedValue;
  const db = await dbValue(def);
  if (db !== '') {
    resolved = { value: db, source: 'db', expiresAt: Date.now() + TTL_MS };
  } else {
    const env = envOrDefault(def);
    resolved = {
      value: env,
      source: env !== '' ? (process.env[def.envName]?.trim() ? 'env' : 'default') : 'none',
      expiresAt: Date.now() + TTL_MS,
    };
  }

  cache.set(key, resolved);
  return resolved.value;
}

export type SettingSnapshot = {
  key: string;
  envName: string;
  label: string;
  group: SettingGroupId;
  type: SettingType;
  help?: string;
  defaultValue?: string;
  masked: string;
  source: 'db' | 'env' | 'default' | 'none';
  configured: boolean;
};

export async function snapshotForUI(): Promise<SettingSnapshot[]> {
  return Promise.all(
    SETTING_DEFS.map(async (def) => {
      const cached = cache.get(def.key);
      const source =
        cached && cached.expiresAt > Date.now() ? cached.source : await dbSource(def);
      const value = await getSetting(def.key);
      return {
        key: def.key,
        envName: def.envName,
        label: def.label,
        group: def.group,
        type: def.type,
        help: def.help,
        defaultValue: def.default,
        masked: def.type === 'secret' ? maskSecret(value) : value,
        source,
        configured: value !== '',
      };
    }),
  );
}

async function dbSource(def: SettingDef): Promise<SettingSnapshot['source']> {
  const db = await dbValue(def);
  if (db !== '') return 'db';
  const env = envOrDefault(def);
  if (env !== '') return process.env[def.envName]?.trim() ? 'env' : 'default';
  return 'none';
}

export function invalidateSettingsCache() {
  cache.clear();
}

// Enregistre les valeurs fournies. Un secret laissé vide est conservé tel quel.
export async function saveSettings(
  values: Record<string, string>,
  updatedBy?: string | null,
): Promise<string[]> {
  const changed: string[] = [];
  for (const def of SETTING_DEFS) {
    const submitted = values[def.key];
    if (submitted === undefined) continue;

    if (def.type === 'secret' && submitted.trim() === '') continue;

    const row = await prisma.appSetting.findUnique({ where: { key: def.key } });
    const stored = def.type === 'secret'
      ? encryptSecret(submitted)
      : submitted;

    if (row) {
      const previous = def.type === 'secret' ? decryptSecret(row.value) : row.value;
      if (previous === submitted) continue;
      await prisma.appSetting.update({
        where: { key: def.key },
        data: { value: stored, updatedBy: updatedBy ?? null },
      });
    } else {
      await prisma.appSetting.create({
        data: {
          key: def.key,
          value: stored,
          isSecret: def.type === 'secret',
          updatedBy: updatedBy ?? null,
        },
      });
    }
    changed.push(def.key);
  }
  invalidateSettingsCache();
  return changed;
}

// Supprime la valeur en base pour revenir à l'environnement / au défaut.
export async function clearSetting(key: string): Promise<void> {
  await prisma.appSetting.deleteMany({ where: { key } });
  invalidateSettingsCache();
}
