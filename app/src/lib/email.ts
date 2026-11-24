import 'server-only';
import { Resend } from 'resend';
import { config } from '@/lib/config';

const globalForResend = globalThis as unknown as { resend?: Resend };

function client() {
  const apiKey = config.resendApiKey;
  if (!apiKey) return null;
  return (globalForResend.resend ??= new Resend(apiKey));
}

export function isEmailProviderConfigured(): boolean {
  return Boolean(config.resendApiKey);
}

export type SendEmailResult =
  | { ok: true; externalId: string }
  | { ok: false; error: string };

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<SendEmailResult> {
  const resend = client();

  if (!resend) {
    return { ok: false, error: 'Fournisseur email non configuré (RESEND_API_KEY manquant).' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: config.emailFrom,
      to: input.to,
      subject: input.subject,
      text: input.text,
    });

    if (error) return { ok: false, error: error.message };
    if (!data?.id) return { ok: false, error: 'Réponse Resend sans identifiant.' };

    return { ok: true, externalId: data.id };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Erreur inconnue lors de l’envoi.',
    };
  }
}
