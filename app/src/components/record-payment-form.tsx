'use client';

import { useActionState } from 'react';
import { recordPayment } from '@/app/actions/billing';
import { PrimaryButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';

const methodOptions = [
  { value: 'BANK_TRANSFER', label: 'Virement' },
  { value: 'CARD', label: 'Carte' },
  { value: 'THRIVECART', label: 'ThriveCart' },
  { value: 'CPF', label: 'CPF' },
  { value: 'CHECK', label: 'Chèque' },
  { value: 'OTHER', label: 'Autre' },
];

export function RecordPaymentForm({ invoiceId, remainingCents }: { invoiceId: string; remainingCents: number }) {
  const [state, formAction, pending] = useActionState(recordPayment, {});

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="invoiceId" value={invoiceId} />
      {state.formError && <p className="text-sm text-red-600">{state.formError}</p>}

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label htmlFor="payAmount" className={labelClasses}>
            Montant (€)
          </label>
          <input
            id="payAmount"
            name="amount"
            type="number"
            step="0.01"
            min="0"
            max={(remainingCents / 100).toFixed(2)}
            className={fieldClasses}
            defaultValue=""
            placeholder="0.00"
            required
          />
        </div>
        <div>
          <label htmlFor="payDate" className={labelClasses}>
            Date
          </label>
          <input id="payDate" name="paymentDate" type="date" className={fieldClasses} required />
        </div>
        <div>
          <label htmlFor="payMethod" className={labelClasses}>
            Mode
          </label>
          <select id="payMethod" name="method" className={fieldClasses} defaultValue="BANK_TRANSFER">
            {methodOptions.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <input id="payReference" name="reference" className={fieldClasses} placeholder="Référence" />
        <input id="payComment" name="comment" className={fieldClasses} placeholder="Commentaire" />
      </div>

      <PrimaryButton>{pending ? 'Enregistrement…' : 'Enregistrer le paiement'}</PrimaryButton>
    </form>
  );
}
