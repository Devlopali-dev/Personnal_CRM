'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createStudent, updateStudent, type StudentFormState } from '@/app/actions/students';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

export function StudentForm({
  mode,
  student,
  companies = [],
}: {
  mode: 'create' | 'edit';
  student?: {
    id: string;
    firstName: string;
    lastName: string;
    email: string | null;
    phone: string | null;
    address: string | null;
    postalCode: string | null;
    city: string | null;
    jobTitle: string | null;
    internalNotes: string | null;
    companyId: string | null;
  };
  companies?: { id: string; name: string }[];
}) {
  const action = mode === 'create' ? createStudent : updateStudent;
  const [state, formAction, pending] = useActionState<StudentFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {student && <input type="hidden" name="id" value={student.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="firstName" className={labelClasses}>
            Prénom
          </label>
          <input
            id="firstName"
            name="firstName"
            className={fieldClasses}
            defaultValue={student?.firstName}
            required
          />
          {e('firstName') && <p className={errorClasses}>{e('firstName')![0]}</p>}
        </div>
        <div>
          <label htmlFor="lastName" className={labelClasses}>
            Nom
          </label>
          <input
            id="lastName"
            name="lastName"
            className={fieldClasses}
            defaultValue={student?.lastName}
            required
          />
          {e('lastName') && <p className={errorClasses}>{e('lastName')![0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="email" className={labelClasses}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className={fieldClasses}
            defaultValue={student?.email ?? ''}
          />
          {e('email') && <p className={errorClasses}>{e('email')![0]}</p>}
        </div>
        <div>
          <label htmlFor="phone" className={labelClasses}>
            Téléphone
          </label>
          <input id="phone" name="phone" className={fieldClasses} defaultValue={student?.phone ?? ''} />
        </div>
      </div>

      <div>
        <label htmlFor="address" className={labelClasses}>
          Adresse
        </label>
        <input id="address" name="address" className={fieldClasses} defaultValue={student?.address ?? ''} />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="postalCode" className={labelClasses}>
            Code postal
          </label>
          <input
            id="postalCode"
            name="postalCode"
            className={fieldClasses}
            defaultValue={student?.postalCode ?? ''}
          />
        </div>
        <div>
          <label htmlFor="city" className={labelClasses}>
            Ville
          </label>
          <input id="city" name="city" className={fieldClasses} defaultValue={student?.city ?? ''} />
        </div>
      </div>

      <div>
        <label htmlFor="companyId" className={labelClasses}>
          Entreprise
        </label>
        <select
          id="companyId"
          name="companyId"
          className={fieldClasses}
          defaultValue={student?.companyId ?? ''}
        >
          <option value="">— Aucune —</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="jobTitle" className={labelClasses}>
          Poste
        </label>
        <input id="jobTitle" name="jobTitle" className={fieldClasses} defaultValue={student?.jobTitle ?? ''} />
      </div>

      <div>
        <label htmlFor="internalNotes" className={labelClasses}>
          Notes internes
        </label>
        <textarea
          id="internalNotes"
          name="internalNotes"
          rows={4}
          className={fieldClasses}
          defaultValue={student?.internalNotes ?? ''}
        />
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Créer l’étudiant' : 'Enregistrer'}
        </PrimaryButton>
        <Link href={student ? `/students/${student.id}` : '/students'}>
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
