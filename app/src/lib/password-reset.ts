import 'server-only';
import { createHash, randomBytes } from 'crypto';
import { prisma } from '@/lib/db';
import { config } from '@/lib/config';

export const PASSWORD_RESET_TTL_SECONDS = 60 * 60;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function generateRawToken(): string {
  return randomBytes(32).toString('base64url');
}

// Crée un token de reset à usage unique pour un utilisateur. Un seul token
// actif par utilisateur : la création purge les précédents.
export async function createPasswordResetToken(userId: string): Promise<string> {
  const raw = generateRawToken();
  const expiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_SECONDS * 1000);

  await prisma.$transaction([
    prisma.passwordResetToken.deleteMany({ where: { userId } }),
    prisma.passwordResetToken.create({
      data: { userId, tokenHash: hashToken(raw), expiresAt },
    }),
  ]);

  return raw;
}

// Résout un token brut, en vérifiant existence, usage unique et expiration.
// Ne consomme pas le token : l'écriture (update mdp + usedAt) se fait en
// transaction dans l'action.
export async function resolvePasswordResetToken(raw: string) {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(raw) },
    include: {
      user: { include: { identities: { where: { provider: 'local' } } } },
    },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) return null;
  const identity = record.user.identities.find((i) => i.passwordHash);
  if (!identity || !record.user.isActive) return null;

  return { record, user: record.user, identity };
}

export function buildResetPasswordLink(rawToken: string): string {
  return `${config.appUrl}/reset-password?token=${encodeURIComponent(rawToken)}`;
}
