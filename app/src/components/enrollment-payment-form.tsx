'use client';

import { useActionState } from 'react';
import { recordEnrollmentPayment, type RecordPaymentFormState } from '@/app/actions/enrollments';
import { PrimaryButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const methodOptions = [
  { value: 'BANK_TRANSFER', label: 'Virement' },
  { value: 'CARD', label: 'Carte' },
  { value: 'THRIVECART', label: 'ThriveCart' },
  { value: 'CPF', label: 'CPF' },
  { value: 'CHECK', label: 'Chèque' },
  { value: 'OTHER', label: 'Autre' },
];

const today = () => new Date().toISOString().slice(0, 10);

export function EnrollmentPaymentForm({ enrollmentId }: { enrollmentId: string }) {
  const [state, formAction, pending] = useActionState<RecordPaymentFormState, FormData>(
    recordEnrollmentPayment,
    {},
  );

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="enrollmentId" value={enrollmentId} />

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-4 gap-3">
        <div>
          <label htmlFor="amount" className={labelClasses}>
            Montant (€)
          </label>
          <input
            id="amount"
            name="amount"
            type="number"
            min="0"
            step="0.01"
            placeholder="ex. 500,00"
            className={fieldClasses}
            required
          />
          {e('amount') && <p className={errorClasses}>{e('amount')![0]}</p>}
        </div>
        <div>
          <label htmlFor="paymentDate" className={labelClasses}>
            Date
          </label>
          <input
            id="paymentDate"
            name="paymentDate"
            type="date"
            defaultValue={today()}
            className={fieldClasses}
            required
          />
          {e('paymentDate') && <p className={errorClasses}>{e('paymentDate')![0]}</p>}
        </div>
        <div>
          <label htmlFor="method" className={labelClasses}>
            Mode
          </label>
          <select id="method" name="method" className={fieldClasses} defaultValue="BANK_TRANSFER">
            {methodOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          {e('method') && <p className={errorClasses}>{e('method')![0]}</p>}
        </div>
        <div className="flex items-end">
          <PrimaryButton>{pending ? '…' : 'Enregistrer'}</PrimaryButton>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="reference" className={labelClasses}>
            Référence (optionnel)
          </label>
          <input
            id="reference"
            name="reference"
            type="text"
            placeholder="ex. VIR-2026-001"
            className={fieldClasses}
          />
        </div>
        <div>
          <label htmlFor="comment" className={labelClasses}>
            Commentaire (optionnel)
          </label>
          <input
            id="comment"
            name="comment"
            type="text"
            placeholder="ex. Acompte 50 %"
            className={fieldClasses}
          />
        </div>
      </div>
    </form>
  );
}
