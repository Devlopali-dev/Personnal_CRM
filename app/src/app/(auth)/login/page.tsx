import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { adminAccountExists } from '@/lib/auth';
import LoginForm from './login-form';

export const metadata: Metadata = { title: 'Connexion — ERP Formation' };
export const instant = false;

export default async function LoginPage() {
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
          ERP Éco-Formation
        </h2>
        <p className="mt-2 text-center text-sm text-gray-600">
          Connectez-vous à votre espace de gestion
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white px-6 py-8 shadow sm:rounded-lg sm:px-10">
          <LoginForm />

          <div className="mt-4 text-sm">
            <Link
              href="/forgot-password"
              className="font-medium text-emerald-600 hover:text-emerald-500"
            >
              Mot de passe oublié&nbsp;?
            </Link>
          </div>

          <div className="mt-6">
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-gray-200" />
              </div>
              <div className="relative flex justify-center text-sm">
                <span className="bg-white px-2 text-gray-500">ou</span>
              </div>
            </div>

            <div className="mt-6">
              <Link
                href="/api/auth/authentik/login"
                className="flex w-full justify-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-700 shadow-sm hover:bg-gray-50"
              >
                Se connecter avec Authentik
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
