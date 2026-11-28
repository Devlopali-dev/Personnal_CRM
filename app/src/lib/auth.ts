import 'server-only';
import { prisma } from '@/lib/db';
import { getSession } from '@/lib/session';
import { Role, canAsync, type Permission } from '@/lib/rbac';
import type { User } from '@prisma/client';

export async function verifyLocalCredentials(email: string, password: string) {
  const identity = await prisma.authIdentity.findFirst({
    where: { provider: 'local', email: email.toLowerCase() },
    include: { user: true },
  });

  if (!identity?.passwordHash || !identity.user.isActive) {
    return null;
  }

  const argon2 = await import('argon2');
  const ok = await argon2.verify(identity.passwordHash, password);
  if (!ok) return null;

  return identity.user;
}

export async function createLocalUser(email: string, name: string, password: string, role: Role) {
  const argon2 = await import('argon2');
  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 19456,
    timeCost: 2,
    parallelism: 1,
  });

  const user = await prisma.user.create({
    data: {
      email: email.toLowerCase(),
      name,
      role,
    },
  });

  await prisma.authIdentity.create({
    data: {
      userId: user.id,
      provider: 'local',
      email: email.toLowerCase(),
      passwordHash,
      isVerified: true,
    },
  });

  return user;
}

// Vrai tant qu'aucun compte administrateur actif n'existe (première connexion).
export async function adminAccountExists(): Promise<boolean> {
  const count = await prisma.user.count({ where: { role: 'ADMIN', isActive: true } });
  return count > 0;
}

// Retourne l'utilisateur courant à partir de la session, ou null.
export async function getCurrentUser() {
  const session = await getSession();
  if (!session.isLoggedIn || !session.userId) return null;

  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user || !user.isActive) return null;

  return user;
}

export async function requirePermission(permission: Permission): Promise<User> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error('Non authentifié.');
  }
  if (!(await canAsync(user.role as Role, permission))) {
    throw new Error('Action non autorisée.');
  }
  return user;
}
