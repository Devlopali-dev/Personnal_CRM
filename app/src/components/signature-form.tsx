'use client';

import { useActionState } from 'react';
import { requestSignature, type SignatureFormState } from '@/app/actions/documents';
import { PrimaryButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';

export function SignatureForm({
  documentId,
  defaultEmail,
}: {
  documentId: string;
  defaultEmail?: string;
}) {
  const [state, formAction, pending] = useActionState<SignatureFormState, FormData>(
    requestSignature,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="documentId" value={documentId} />

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div>
        <label htmlFor="signerEmail" className={labelClasses}>
          Email du signataire
        </label>
        <input
          id="signerEmail"
          name="signerEmail"
          type="email"
          className={fieldClasses}
          defaultValue={defaultEmail ?? ''}
          placeholder="etudiant@exemple.fr"
          required
        />
      </div>

      <div className="flex gap-2 pt-1">
        <PrimaryButton>{pending ? 'Envoi…' : 'Envoyer pour signature'}</PrimaryButton>
      </div>
    </form>
  );
}
