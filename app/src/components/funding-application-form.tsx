'use client';

import { useActionState } from 'react';
import Link from 'next/link';
import {
  createFundingApplication,
  updateFundingApplication,
  type FundingFormState,
} from '@/app/actions/funding';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const typeLabels: Record<string, string> = {
  CPF: 'CPF',
  OPCO: 'OPCO',
  COMPANY: 'Entreprise',
  PRIVATE: 'Privé',
};

const statusOptions = [
  { value: 'TO_CREATE', label: 'À créer' },
  { value: 'IN_PREPARATION', label: 'En préparation' },
  { value: 'SENT', label: 'Envoyé' },
  { value: 'PENDING', label: 'En attente' },
  { value: 'ACCEPTED', label: 'Accepté' },
  { value: 'REJECTED', label: 'Refusé' },
  { value: 'CANCELLED', label: 'Annulé' },
];

function centsToEurInput(cents?: number | null): string {
  if (cents == null) return '';
  return (cents / 100).toFixed(2);
}

function dateInput(date?: Date | null): string {
  if (!date) return '';
  const d = new Date(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

type ApplicationShape = {
  id: string;
  enrollmentId: string;
  fundingOrganizationId: string | null;
  type: string;
  dossierReference: string | null;
  amountRequestedCents: number | null;
  amountAcceptedCents: number | null;
  requestDate: Date | null;
  acceptanceDate: Date | null;
  invoiceDate: Date | null;
  invoiceNumber: string | null;
  amountReceivedCents: number | null;
  receivedDate: Date | null;
  status: string;
  comments: string | null;
};

export function FundingApplicationForm({
  mode,
  application,
  enrollments,
  organizations,
}: {
  mode: 'create' | 'edit';
  application?: ApplicationShape;
  enrollments: {
    id: string;
    student: { lastName: string; firstName: string };
    training: { name: string };
  }[];
  organizations: { id: string; name: string; type: string }[];
}) {
  const action = mode === 'create' ? createFundingApplication : updateFundingApplication;
  const [state, formAction, pending] = useActionState<FundingFormState, FormData>(action, {});

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {application && <input type="hidden" name="id" value={application.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="enrollmentId" className={labelClasses}>
            Inscription
          </label>
          <select
            id="enrollmentId"
            name="enrollmentId"
            className={fieldClasses}
            defaultValue={application?.enrollmentId ?? ''}
            required
          >
            <option value="" disabled>
              Sélectionner une inscription
            </option>
            {enrollments.map((en) => (
              <option key={en.id} value={en.id}>
                {en.student.lastName} {en.student.firstName} — {en.training.name}
              </option>
            ))}
          </select>
          {e('enrollmentId') && <p className={errorClasses}>{e('enrollmentId')![0]}</p>}
        </div>
        <div>
          <label htmlFor="type" className={labelClasses}>
            Type
          </label>
          <select
            id="type"
            name="type"
            className={fieldClasses}
            defaultValue={application?.type ?? 'OPCO'}
          >
            {Object.entries(typeLabels).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="organizationId" className={labelClasses}>
            Organisme
          </label>
          <select
            id="organizationId"
            name="organizationId"
            className={fieldClasses}
            defaultValue={application?.fundingOrganizationId ?? ''}
          >
            <option value="">—</option>
            {organizations.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name} ({typeLabels[o.type] ?? o.type})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="newOrganizationName" className={labelClasses}>
            ou nouvel organisme
          </label>
          <input
            id="newOrganizationName"
            name="newOrganizationName"
            className={fieldClasses}
            placeholder="Créer un organisme à la volée"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="dossierReference" className={labelClasses}>
            Référence du dossier
          </label>
          <input
            id="dossierReference"
            name="dossierReference"
            className={fieldClasses}
            defaultValue={application?.dossierReference ?? ''}
          />
        </div>
        <div>
          <label htmlFor="status" className={labelClasses}>
            Statut
          </label>
          <select
            id="status"
            name="status"
            className={fieldClasses}
            defaultValue={application?.status ?? 'TO_CREATE'}
          >
            {statusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="amountRequested" className={labelClasses}>
            Montant demandé (€)
          </label>
          <input
            id="amountRequested"
            name="amountRequested"
            type="number"
            step="0.01"
            min="0"
            className={fieldClasses}
            defaultValue={centsToEurInput(application?.amountRequestedCents)}
          />
        </div>
        <div>
          <label htmlFor="amountAccepted" className={labelClasses}>
            Montant accepté (€)
          </label>
          <input
            id="amountAccepted"
            name="amountAccepted"
            type="number"
            step="0.01"
            min="0"
            className={fieldClasses}
            defaultValue={centsToEurInput(application?.amountAcceptedCents)}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label htmlFor="requestDate" className={labelClasses}>
            Date de demande
          </label>
          <input
            id="requestDate"
            name="requestDate"
            type="date"
            className={fieldClasses}
            defaultValue={dateInput(application?.requestDate)}
          />
        </div>
        <div>
          <label htmlFor="acceptanceDate" className={labelClasses}>
            Date d&apos;acceptation
          </label>
          <input
            id="acceptanceDate"
            name="acceptanceDate"
            type="date"
            className={fieldClasses}
            defaultValue={dateInput(application?.acceptanceDate)}
          />
        </div>
        <div>
          <label htmlFor="invoiceDate" className={labelClasses}>
            Date de facture
          </label>
          <input
            id="invoiceDate"
            name="invoiceDate"
            type="date"
            className={fieldClasses}
            defaultValue={dateInput(application?.invoiceDate)}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="invoiceNumber" className={labelClasses}>
            N° de facture
          </label>
          <input
            id="invoiceNumber"
            name="invoiceNumber"
            className={fieldClasses}
            defaultValue={application?.invoiceNumber ?? ''}
          />
        </div>
        <div>
          <label htmlFor="amountReceived" className={labelClasses}>
            Montant encaissé (€)
          </label>
          <input
            id="amountReceived"
            name="amountReceived"
            type="number"
            step="0.01"
            min="0"
            className={fieldClasses}
            defaultValue={centsToEurInput(application?.amountReceivedCents)}
          />
        </div>
      </div>

      <div>
        <label htmlFor="comments" className={labelClasses}>
          Commentaires
        </label>
        <textarea
          id="comments"
          name="comments"
          rows={3}
          className={fieldClasses}
          defaultValue={application?.comments ?? ''}
        />
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Créer le dossier' : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/funding">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
