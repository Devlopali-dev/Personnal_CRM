'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { createCompany, updateCompany, type CompanyFormState } from '@/app/actions/companies';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

type CompanyShape = {
  id: string;
  name: string;
  siret: string | null;
  address: string | null;
  postalCode: string | null;
  city: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

export function CompanyForm({
  mode,
  company,
}: {
  mode: 'create' | 'edit';
  company?: CompanyShape;
}) {
  const action = mode === 'create' ? createCompany : updateCompany;
  const [state, formAction, pending] = useActionState<CompanyFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {company && <input type="hidden" name="id" value={company.id} />}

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
            defaultValue={company?.name ?? ''}
            placeholder="Ex. Atelier Bio Matériaux"
            required
          />
          {e('name') && <p className={errorClasses}>{e('name')![0]}</p>}
        </div>
        <div>
          <label htmlFor="siret" className={labelClasses}>
            SIRET
          </label>
          <input
            id="siret"
            name="siret"
            className={fieldClasses}
            defaultValue={company?.siret ?? ''}
            placeholder="Ex. 12345678900012"
          />
          {e('siret') && <p className={errorClasses}>{e('siret')![0]}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="address" className={labelClasses}>
          Adresse
        </label>
        <input
          id="address"
          name="address"
          className={fieldClasses}
          defaultValue={company?.address ?? ''}
        />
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
            defaultValue={company?.postalCode ?? ''}
          />
        </div>
        <div>
          <label htmlFor="city" className={labelClasses}>
            Ville
          </label>
          <input id="city" name="city" className={fieldClasses} defaultValue={company?.city ?? ''} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="contactEmail" className={labelClasses}>
            Email de contact
          </label>
          <input
            id="contactEmail"
            name="contactEmail"
            type="email"
            className={fieldClasses}
            defaultValue={company?.contactEmail ?? ''}
          />
          {e('contactEmail') && <p className={errorClasses}>{e('contactEmail')![0]}</p>}
        </div>
        <div>
          <label htmlFor="contactPhone" className={labelClasses}>
            Téléphone
          </label>
          <input
            id="contactPhone"
            name="contactPhone"
            className={fieldClasses}
            defaultValue={company?.contactPhone ?? ''}
          />
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Créer l’entreprise' : 'Enregistrer'}
        </PrimaryButton>
        <Link href={company ? `/companies/${company.id}` : '/companies'}>
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
