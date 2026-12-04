'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { createSession } from '@/lib/session';
import { logAudit } from '@/lib/audit';
import { isEmailProviderConfigured, sendEmail } from '@/lib/email';
import { buildResetPasswordLink, createPasswordResetToken, resolvePasswordResetToken } from '@/lib/password-reset';

const RequestResetSchema = z.object({
  email: z.string().email('Adresse email invalide').trim().toLowerCase(),
});

export type RequestPasswordResetState = {
  errors?: { email?: string[]; form?: string[] };
  success?: boolean;
  message?: string;
};

export async function requestPasswordReset(
  _prev: RequestPasswordResetState | undefined,
  formData: FormData,
): Promise<RequestPasswordResetState> {
  const parsed = RequestResetSchema.safeParse({ email: formData.get('email') });
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  // Anti-énumération : la réponse est identique quel que soit le compte. Sans
  // fournisseur d'email, aucun token n'est créé mais le message générique est
  // renvoyé tel quel (ne révèle ni l'existence du compte ni la config).
  if (!(await isEmailProviderConfigured())) {
    return { success: true, message: defaultMessage() };
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
    include: { identities: { where: { provider: 'local' } } },
  });
  const identity = user?.identities.find((i) => i.passwordHash);

  // Réponse générique : ne révèle pas si le compte existe ni son mode d'auth.
  if (!user || !user.isActive || !identity) {
    return { success: true, message: defaultMessage() };
  }

  const raw = await createPasswordResetToken(user.id);
  const subject = 'Réinitialisation de votre mot de passe';
  const link = buildResetPasswordLink(raw);
  const text = [
    'Bonjour,',
    '',
    'Nous avons reçu une demande de réinitialisation du mot de passe de votre compte ERP Formation.',
    '',
    `Cliquez sur le lien ci-dessous pour choisir un nouveau mot de passe (valable 1 heure) :`,
    link,
    '',
    "Si vous n'êtes pas à l'origine de cette demande, ignorez cet email ; votre mot de passe restera inchangé.",
    '',
    '— ERP Éco-Formation',
  ].join('\n');

  const result = await sendEmail({ to: user.email, subject, text });

  await prisma.emailLog.create({
    data: {
      toEmail: user.email,
      subject,
      body: text,
      status: result.ok ? 'SENT' : 'FAILED',
      externalId: result.ok ? result.externalId : undefined,
      error: result.ok ? undefined : result.error,
    },
  });

  await logAudit({
    action: 'requestPasswordReset',
    entityType: 'User',
    entityId: user.id,
  });

  return { success: true, message: defaultMessage() };
}

function defaultMessage(): string {
  return 'Si un compte local existe pour cet email, un lien de réinitialisation vient de lui être envoyé.';
}

const ResetPasswordSchema = z
  .object({
    token: z.string().min(1, 'Lien invalide.'),
    password: z.string().min(8, 'Mot de passe requis (8 caractères min).'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  });

export type ResetPasswordState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function resetPassword(
  _prev: ResetPasswordState | undefined,
  formData: FormData,
): Promise<ResetPasswordState> {
  const parsed = ResetPasswordSchema.safeParse({
    token: formData.get('token'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const resolved = await resolvePasswordResetToken(parsed.data.token);
  if (!resolved) {
    return { formError: 'Ce lien de réinitialisation est invalide ou a expiré. Refaites une demande.' };
  }

  const argon2 = await import('argon2');
  const passwordHash = await argon2.hash(parsed.data.password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  await prisma.$transaction([
    prisma.authIdentity.update({
      where: { id: resolved.identity.id },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: resolved.record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  await logAudit({
    action: 'resetPassword',
    entityType: 'User',
    entityId: resolved.user.id,
  });

  await createSession({
    userId: resolved.user.id,
    email: resolved.user.email,
    name: resolved.user.name,
    role: resolved.user.role,
  });

  redirect('/');
}
