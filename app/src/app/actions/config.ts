'use server';

import { revalidatePath } from 'next/cache';
import { requirePermission, getCurrentUser } from '@/lib/auth';
import { logAudit } from '@/lib/audit';
import { SETTING_DEFS, getSetting, saveSettings } from '@/lib/settings';
import { sendEmail } from '@/lib/email-core';
import { fetchThriveCartTransactions } from '@/lib/thrivecart-core';

export type ConfigFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
  success?: boolean;
};

function validate(values: Record<string, string>): Record<string, string[]> {
  const errors: Record<string, string[]> = {};
  for (const def of SETTING_DEFS) {
    const value = values[def.key] ?? '';
    if (def.type === 'secret' && value.trim() === '') continue;
    if (def.type === 'url' && value.trim() !== '') {
      try {
        new URL(value.trim());
      } catch {
        errors[def.key] = ['URL invalide.'];
      }
    }
  }
  return errors;
}

export async function saveConfigSettings(
  _prev: ConfigFormState | undefined,
  formData: FormData,
): Promise<ConfigFormState> {
  await requirePermission('admin.write');

  const values: Record<string, string> = {};
  for (const def of SETTING_DEFS) {
    const raw = formData.get(def.key);
    if (raw !== null) values[def.key] = String(raw);
  }

  const errors = validate(values);
  if (Object.keys(errors).length > 0) return { errors };

  const user = await getCurrentUser();
  const changed = await saveSettings(values, user?.id ?? null);
  if (changed.length > 0) {
    await logAudit({
      action: 'update',
      entityType: 'AppSetting',
      entityId: 'settings',
      newValues: { keys: changed },
    });
  }

  revalidatePath('/admin/config');
  return { success: true };
}

export async function testConnection(
  _prev: ConfigFormState | undefined,
  formData: FormData,
): Promise<ConfigFormState> {
  await requirePermission('admin.write');

  const provider = formData.get('provider');
  if (typeof provider !== 'string' || !provider) {
    return { formError: 'Fournisseur manquant.' };
  }

  try {
    if (provider === 'resend') {
      const apiKey = await getSetting('RESEND_API_KEY');
      if (!apiKey) return { formError: 'Clé API Resend non configurée.' };
      const user = await getCurrentUser();
      if (!user?.email) return { formError: 'Aucun utilisateur courant avec email.' };
      const result = await sendEmail({
        to: user.email,
        subject: 'Test de configuration Resend',
        text: 'Email de test envoyé depuis la page Configuration.',
      });
      if (!result.ok) return { formError: `Échec de l'envoi : ${result.error}` };
      return { success: true };
    }

    if (provider === 'documenso') {
      const [apiUrl, apiToken] = await Promise.all([
        getSetting('DOCUMENSO_API_URL'),
        getSetting('DOCUMENSO_API_TOKEN'),
      ]);
      if (!apiToken) return { formError: 'Token API Documenso non configuré.' };
      const response = await fetch(`${apiUrl}/documents`, {
        headers: { Authorization: apiToken },
      });
      if (!response.ok) {
        return { formError: `Échec de la connexion Documenso (${response.status}).` };
      }
      return { success: true };
    }

    if (provider === 'thrivecart') {
      const apiKey = await getSetting('THRIVECART_API_KEY');
      if (!apiKey) return { formError: 'Clé API ThriveCart non configurée.' };
      const { meta } = await fetchThriveCartTransactions(apiKey, { page: 1, perPage: 1 });
      if (meta && typeof meta.total === 'number') {
        return { success: true };
      }
      return { formError: 'Réponse ThriveCart invalide.' };
    }

    if (provider === 'authentik') {
      const [enabled, issuer] = await Promise.all([
        getSetting('AUTHENTIK_ENABLED'),
        getSetting('AUTHENTIK_ISSUER'),
      ]);
      if (enabled !== 'true') return { formError: 'Authentik désactivé (AUTHENTIK_ENABLED).' };
      if (!issuer) return { formError: 'Issuer Authentik non configuré.' };
      const response = await fetch(
        `${issuer.replace(/\/$/, '')}/.well-known/openid-configuration`,
      );
      if (!response.ok) {
        return { formError: `Échec de la connexion Authentik (${response.status}).` };
      }
      return { success: true };
    }

    return { formError: `Fournisseur inconnu : ${provider}` };
  } catch (err) {
    return { formError: err instanceof Error ? err.message : 'Erreur inconnue.' };
  }
}
