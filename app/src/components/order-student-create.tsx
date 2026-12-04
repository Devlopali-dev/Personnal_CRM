'use client';

import { useActionState, useState } from 'react';
import { createStudentForOrder, type CreateStudentForOrderFormState } from '@/app/actions/thrivecart';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';

export function OrderStudentCreate({
  orderId,
  firstName,
  lastName,
  email,
}: {
  orderId: string;
  firstName?: string | null;
  lastName?: string | null;
  email?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction, pending] = useActionState<CreateStudentForOrderFormState, FormData>(
    createStudentForOrder,
    {},
  );

  if (state.success) {
    return (
      <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
        Fiche élève créée et commande rapprochée.
      </p>
    );
  }

  return (
    <div className="rounded-lg border border-dashed border-slate-300 p-3">
      {!open ? (
        <GhostButton onClick={() => setOpen(true)}>Créer la fiche élève</GhostButton>
      ) : (
        <form action={formAction} className="space-y-3">
          <input type="hidden" name="orderId" value={orderId} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`firstName-${orderId}`} className={labelClasses}>
                Prénom
              </label>
              <input
                id={`firstName-${orderId}`}
                name="firstName"
                className={fieldClasses}
                defaultValue={firstName ?? ''}
                required
              />
            </div>
            <div>
              <label htmlFor={`lastName-${orderId}`} className={labelClasses}>
                Nom
              </label>
              <input
                id={`lastName-${orderId}`}
                name="lastName"
                className={fieldClasses}
                defaultValue={lastName ?? ''}
                required
              />
            </div>
          </div>
          <div>
            <label htmlFor={`email-${orderId}`} className={labelClasses}>
              Email
            </label>
            <input
              id={`email-${orderId}`}
              name="email"
              type="email"
              className={fieldClasses}
              defaultValue={email ?? ''}
            />
          </div>

          {state.formError && (
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
          )}

          <div className="flex gap-2">
            <PrimaryButton>{pending ? 'Création…' : 'Créer et lier'}</PrimaryButton>
            <GhostButton onClick={() => setOpen(false)}>Annuler</GhostButton>
          </div>
        </form>
      )}
    </div>
  );
}
