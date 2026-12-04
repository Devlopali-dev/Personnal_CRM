import { Resend } from 'resend';
import { getSetting } from '@/lib/settings';

const globalForResend = globalThis as unknown as { resend?: Resend };

async function client() {
  const apiKey = await getSetting('RESEND_API_KEY');
  if (!apiKey) return null;
  return (globalForResend.resend ??= new Resend(apiKey));
}

export async function isEmailProviderConfigured(): Promise<boolean> {
  return Boolean(await getSetting('RESEND_API_KEY'));
}

export type SendEmailResult =
  | { ok: true; externalId: string }
  | { ok: false; error: string };

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<SendEmailResult> {
  const resend = await client();

  if (!resend) {
    return { ok: false, error: 'Fournisseur email non configuré (RESEND_API_KEY manquant).' };
  }

  try {
    const { data, error } = await resend.emails.send({
      from: await getSetting('EMAIL_FROM'),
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
