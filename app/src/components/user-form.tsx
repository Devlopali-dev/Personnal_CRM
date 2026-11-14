'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createUser, updateUser, type AdminFormState } from '@/app/actions/admin';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const roleOptions = [
  { value: 'ADMIN', label: 'Admin' },
  { value: 'TRAINER', label: 'Formateur' },
  { value: 'ASSISTANT', label: 'Assistant' },
  { value: 'STUDENT', label: 'Étudiant' },
];

type UserShape = {
  id: string;
  email: string;
  name: string | null;
  role: string;
  isActive: boolean;
};

export function UserForm({
  mode,
  user,
}: {
  mode: 'create' | 'edit';
  user?: UserShape;
}) {
  const action = mode === 'create' ? createUser : updateUser;
  const [state, formAction, pending] = useActionState<AdminFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {user && <input type="hidden" name="id" value={user.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="name" className={labelClasses}>
            Nom
          </label>
          <input
            id="name"
            name="name"
            className={fieldClasses}
            defaultValue={user?.name ?? ''}
            placeholder="Ex. Marie Dupont"
          />
          {e('name') && <p className={errorClasses}>{e('name')![0]}</p>}
        </div>
        <div>
          <label htmlFor="role" className={labelClasses}>
            Rôle
          </label>
          <select
            id="role"
            name="role"
            className={fieldClasses}
            defaultValue={user?.role ?? 'TRAINER'}
          >
            {roleOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {e('role') && <p className={errorClasses}>{e('role')![0]}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="email" className={labelClasses}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className={fieldClasses}
          defaultValue={user?.email ?? ''}
          placeholder="prenom.nom@exemple.fr"
          required
        />
        {e('email') && <p className={errorClasses}>{e('email')![0]}</p>}
      </div>

      <div>
        <label htmlFor="password" className={labelClasses}>
          {mode === 'create' ? 'Mot de passe' : 'Nouveau mot de passe (laisser vide pour conserver)'}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          className={fieldClasses}
          autoComplete="new-password"
          required={mode === 'create'}
        />
        {e('password') && <p className={errorClasses}>{e('password')![0]}</p>}
      </div>

      {mode === 'edit' && user && (
        <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <input
            type="checkbox"
            name="isActive"
            className="h-4 w-4 rounded border-slate-300 text-blue-600"
            defaultChecked={user.isActive}
          />
          Compte actif
        </label>
      )}

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending
            ? 'Enregistrement…'
            : mode === 'create'
              ? 'Créer l’utilisateur'
              : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/admin">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
