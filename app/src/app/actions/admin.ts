'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { prisma } from '@/lib/db';
import { requirePermission, createLocalUser } from '@/lib/auth';
import { Role } from '@/lib/rbac';

const UserSchema = z.object({
  email: z.string().trim().email('Email invalide').toLowerCase(),
  name: z.string().trim().optional().default(''),
  role: z.enum(['ADMIN', 'TRAINER', 'ASSISTANT', 'STUDENT']),
  isActive: z.boolean(),
  password: z.string().optional(),
});

export type AdminFormState = {
  errors?: Record<string, string[] | undefined>;
  formError?: string;
};

export async function createUser(
  _prev: AdminFormState | undefined,
  formData: FormData,
): Promise<AdminFormState> {
  await requirePermission('admin.write');

  const parsed = UserSchema.safeParse({
    email: formData.get('email'),
    name: formData.get('name'),
    role: formData.get('role'),
    isActive: true,
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const password = parsed.data.password ?? '';
  if (!password || password.length < 8) {
    return { errors: { password: ['Mot de passe requis (8 caractères min).'] } };
  }

  const existing = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (existing) {
    return { formError: 'Un utilisateur avec cet email existe déjà.' };
  }

  const user = await createLocalUser(
    parsed.data.email,
    parsed.data.name || parsed.data.email,
    password,
    parsed.data.role as Role,
  );

  revalidatePath('/admin');
  redirect(`/admin/${user.id}`);
}

export async function updateUser(
  _prev: AdminFormState | undefined,
  formData: FormData,
): Promise<AdminFormState> {
  await requirePermission('admin.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) {
    return { formError: 'Identifiant manquant.' };
  }

  const parsed = UserSchema.safeParse({
    email: formData.get('email'),
    name: formData.get('name'),
    role: formData.get('role'),
    isActive: formData.get('isActive') === 'on',
    password: formData.get('password') ? String(formData.get('password')) : undefined,
  });

  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors };
  }

  const data: {
    name: string | null;
    role: Role;
    isActive: boolean;
    email: string;
  } = {
    name: parsed.data.name || null,
    role: parsed.data.role as Role,
    isActive: parsed.data.isActive,
    email: parsed.data.email,
  };

  await prisma.user.update({ where: { id }, data });

  if (parsed.data.password) {
    const argon2 = await import('argon2');
    const passwordHash = await argon2.hash(parsed.data.password, {
      type: argon2.argon2id,
      memoryCost: 19456,
      timeCost: 2,
      parallelism: 1,
    });
    await prisma.authIdentity.updateMany({
      where: { userId: id, provider: 'local' },
      data: { passwordHash },
    });
  }

  revalidatePath('/admin');
  revalidatePath(`/admin/${id}`);
  redirect(`/admin/${id}`);
}

export async function toggleUserActive(formData: FormData) {
  await requirePermission('admin.write');

  const id = formData.get('id');
  if (typeof id !== 'string' || !id) return;

  const user = await prisma.user.findUnique({ where: { id } });
  if (!user) return;

  await prisma.user.update({
    where: { id },
    data: { isActive: !user.isActive },
  });

  revalidatePath('/admin');
  revalidatePath(`/admin/${id}`);
}
