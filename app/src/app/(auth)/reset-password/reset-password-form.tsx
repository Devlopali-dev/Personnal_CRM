'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { resetPassword, type ResetPasswordState } from '@/app/actions/password';

export default function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<ResetPasswordState, FormData>(
    resetPassword,
    {},
  );

  return (
    <form action={formAction} className="mt-8 space-y-6">
      <input type="hidden" name="token" value={token} />

      <div>
        <label htmlFor="password" className="block text-sm font-medium text-gray-700">
          Nouveau mot de passe
        </label>
        <div className="mt-1">
          <input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            className="block w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 placeholder-gray-400 focus:border-emerald-500 focus:outline-none focus:ring-emerald-500 sm:text-sm"
            placeholder="8 caractères minimum"
          />
        </div>
        {state?.errors?.password && (
          <p className="mt-1 text-sm text-red-600">{state.errors.password[0]}</p>
        )}
      </div>

      <div>
        <label htmlFor="confirmPassword" className="block text-sm font-medium text-gray-700">
          Confirmer le mot de passe
        </label>
        <div className="mt-1">
          <input
            id="confirmPassword"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            className="block w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 placeholder-gray-400 focus:border-emerald-500 focus:outline-none focus:ring-emerald-500 sm:text-sm"
            placeholder="••••••••"
          />
        </div>
        {state?.errors?.confirmPassword && (
          <p className="mt-1 text-sm text-red-600">{state.errors.confirmPassword[0]}</p>
        )}
      </div>

      {state?.formError && (
        <div className="rounded-md bg-red-50 p-3">
          <p className="text-sm text-red-700">{state.formError}</p>
        </div>
      )}

      <div>
        <button
          type="submit"
          disabled={pending}
          className="flex w-full justify-center rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50"
        >
          {pending ? 'Enregistrement…' : 'Enregistrer le nouveau mot de passe'}
        </button>
      </div>

      <p className="text-center text-sm text-gray-600">
        <Link href="/login" className="font-medium text-emerald-600 hover:text-emerald-500">
          Retour à la connexion
        </Link>
      </p>
    </form>
  );
}
