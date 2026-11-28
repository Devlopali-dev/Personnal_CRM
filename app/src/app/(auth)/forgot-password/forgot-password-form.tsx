'use client';

import Link from 'next/link';
import { useActionState } from 'react';
import { requestPasswordReset, type RequestPasswordResetState } from '@/app/actions/password';

export default function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState<RequestPasswordResetState, FormData>(
    requestPasswordReset,
    {},
  );

  return (
    <form action={formAction} className="mt-8 space-y-6">
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700">
          Adresse email
        </label>
        <div className="mt-1">
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="block w-full rounded-md border border-gray-300 px-3 py-2 text-gray-900 placeholder-gray-400 focus:border-emerald-500 focus:outline-none focus:ring-emerald-500 sm:text-sm"
            placeholder="vous@exemple.fr"
          />
        </div>
        {state?.errors?.email && (
          <p className="mt-1 text-sm text-red-600">{state.errors.email[0]}</p>
        )}
      </div>

      {state?.success && state.message && (
        <div className="rounded-md bg-emerald-50 p-3">
          <p className="text-sm text-emerald-800">{state.message}</p>
        </div>
      )}

      {state?.errors?.form && (
        <div className="rounded-md bg-red-50 p-3">
          <p className="text-sm text-red-700">{state.errors.form[0]}</p>
        </div>
      )}

      <div>
        <button
          type="submit"
          disabled={pending}
          className="flex w-full justify-center rounded-md bg-emerald-600 px-3 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-50"
        >
          {pending ? 'Envoi…' : 'Envoyer le lien de réinitialisation'}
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
