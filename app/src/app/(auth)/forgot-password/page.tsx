import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { adminAccountExists } from '@/lib/auth';
import ForgotPasswordForm from './forgot-password-form';

export const metadata: Metadata = { title: 'Mot de passe oublié — ERP Formation' };
export const instant = false;

export default async function ForgotPasswordPage() {
  const hasAdmin = await adminAccountExists();
  if (!hasAdmin) redirect('/setup');

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gray-50 py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="flex justify-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-600 text-xl font-bold text-white">
            EF
          </div>
        </div>
        <h2 className="mt-6 text-center text-3xl font-extrabold tracking-tight text-gray-900">
          Mot de passe oublié
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          Indiquez votre adresse email pour recevoir un lien de réinitialisation.
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white px-6 py-8 shadow sm:rounded-lg sm:px-10">
          <ForgotPasswordForm />
        </div>
      </div>
    </div>
  );
}
