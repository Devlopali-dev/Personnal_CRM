import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { adminAccountExists } from '@/lib/auth';
import ResetPasswordForm from './reset-password-form';

export const metadata: Metadata = { title: 'Nouveau mot de passe — ERP Formation' };
export const instant = false;

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const hasAdmin = await adminAccountExists();
  if (!hasAdmin) redirect('/setup');

  const { token } = await searchParams;
  if (!token) redirect('/forgot-password');

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gray-50 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-xl font-bold text-white">
            EF
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold tracking-tight text-gray-900">
          Choisir un nouveau mot de passe
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          Définissez un nouveau mot de passe pour votre compte.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white px-6 py-8 shadow sm:rounded-lg sm:px-10">
          <ResetPasswordForm token={token} />
        </div>
      </div>
    </div>
  );
}
