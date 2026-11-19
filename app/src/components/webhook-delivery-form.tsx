'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import { simulateWebhookDelivery, type WebhookDeliveryFormState } from '@/app/actions/webhook-deliveries';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

export function WebhookDeliveryForm() {
  const [state, formAction, pending] = useActionState<WebhookDeliveryFormState, FormData>(
    simulateWebhookDelivery,
    {},
  );

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div>
        <label htmlFor="eventType" className={labelClasses}>
          Type d’événement
        </label>
        <input
          id="eventType"
          name="eventType"
          className={fieldClasses}
          placeholder="ex. order.created"
          required
        />
        {e('eventType') && <p className={errorClasses}>{e('eventType')![0]}</p>}
      </div>

      <div>
        <label htmlFor="targetUrl" className={labelClasses}>
          URL cible
        </label>
        <input
          id="targetUrl"
          name="targetUrl"
          type="url"
          className={fieldClasses}
          placeholder="https://exemple.fr/hooks/..."
          required
        />
        {e('targetUrl') && <p className={errorClasses}>{e('targetUrl')![0]}</p>}
      </div>

      <div>
        <label htmlFor="payload" className={labelClasses}>
          Payload (JSON)
        </label>
        <textarea
          id="payload"
          name="payload"
          rows={4}
          className={fieldClasses}
          placeholder='{ "amount": 99 }'
        />
        {e('payload') && <p className={errorClasses}>{e('payload')![0]}</p>}
      </div>

      <div>
        <label htmlFor="status" className={labelClasses}>
          Statut simulé
        </label>
        <select id="status" name="status" className={fieldClasses} defaultValue="PENDING" required>
          <option value="PENDING">En attente</option>
          <option value="SUCCESS">Réussi</option>
          <option value="FAILED">Échec</option>
        </select>
        {e('status') && <p className={errorClasses}>{e('status')![0]}</p>}
      </div>

      <div>
        <label htmlFor="lastError" className={labelClasses}>
          Message d’erreur (si échec)
        </label>
        <input
          id="lastError"
          name="lastError"
          className={fieldClasses}
          placeholder="URL injoignable"
        />
        {e('lastError') && <p className={errorClasses}>{e('lastError')![0]}</p>}
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Envoi…' : 'Simuler l’envoi'}
        </PrimaryButton>
        <Link href="/automations/deliveries">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
