'use client';

import { useActionState } from 'react';
import { importInvoiceDocument, type ImportInvoiceFormState } from '@/app/actions/documents';
import { PrimaryButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const errorClasses = 'mt-1 text-xs text-red-600';

export function ImportInvoiceForm({ orderId }: { orderId: string }) {
  const [state, formAction, pending] = useActionState<ImportInvoiceFormState, FormData>(
    importInvoiceDocument,
    {},
  );

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="orderId" value={orderId} />

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div>
        <input id="file" name="file" type="file" accept="application/pdf,.pdf" className={fieldClasses} required />
        {state.errors?.file && <p className={errorClasses}>{state.errors.file[0]}</p>}
      </div>

      <PrimaryButton>{pending ? 'Import…' : 'Importer la facture (PDF)'}</PrimaryButton>
    </form>
  );
}
