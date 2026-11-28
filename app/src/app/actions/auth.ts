'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { adminAccountExists, verifyLocalCredentials, createLocalUser } from '@/lib/auth';
import { createSession, destroySession } from '@/lib/session';
import { Role } from '@/lib/rbac';
import { logAudit } from '@/lib/audit';

const LoginSchema = z.object({
  email: z.string().email().trim().toLowerCase(),
  password: z.string().min(1),
});

export type LoginState = { errors?: { email?: string[]; password?: string[]; form?: string[] } };

export async function login(_prev: LoginState | undefined, formData: FormData): Promise<LoginState> {
  const parsed = LoginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const { email, password } = parsed.data;
  const user = await verifyLocalCredentials(email, password);

  if (!user) {
    return { errors: { form: ['Identifiants invalides.'] } };
  }

  await createSession({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
  });

  redirect('/');
}

export async function logout() {
  await destroySession();
  redirect('/login');
}

const SetupSchema = z
  .object({
    name: z.string().trim().optional().default(''),
    email: z.string().trim().email('Email invalide').toLowerCase(),
    password: z.string().min(8, 'Mot de passe requis (8 caractères min).'),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Les mots de passe ne correspondent pas.',
    path: ['confirmPassword'],
  });

export type SetupState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function setupAdmin(
  _prev: SetupState | undefined,
  formData: FormData,
): Promise<SetupState> {
  if (await adminAccountExists()) {
    redirect('/login');
  }

  const parsed = SetupSchema.safeParse({
    name: formData.get('name'),
    email: formData.get('email'),
    password: formData.get('password'),
    confirmPassword: formData.get('confirmPassword'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    return { formError: 'Un utilisateur avec cet email existe déjà.' };
  }

  const user = await createLocalUser(
    parsed.data.email,
    parsed.data.name || parsed.data.email,
    parsed.data.password,
    Role.ADMIN,
  );

  await logAudit({
    action: 'create',
    entityType: 'User',
    entityId: user.id,
    newValues: { email: parsed.data.email, name: user.name, role: 'ADMIN' },
  });

  await createSession({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
  });

  redirect('/');
}
