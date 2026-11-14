'use server';

import { redirect } from 'next/navigation';
import { z } from 'zod';
import { verifyLocalCredentials } from '@/lib/auth';
import { createSession, destroySession } from '@/lib/session';
import { Role } from '@/lib/rbac';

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
