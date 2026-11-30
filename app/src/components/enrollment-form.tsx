'use client';

import { useActionState, useMemo, useState } from 'react';
import Link from 'next/link';
import { createEnrollment, updateEnrollment, type EnrollmentFormState } from '@/app/actions/enrollments';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const adminStatusOptions = [
  { value: 'RECEIVED', label: 'Reçu' },
  { value: 'INCOMPLETE', label: 'Incomplet' },
  { value: 'AWAITING_FUNDING', label: 'En attente de financement' },
  { value: 'VALIDATED', label: 'Validé' },
  { value: 'IN_PROGRESS', label: 'En cours' },
  { value: 'COMPLETED', label: 'Terminé' },
  { value: 'CANCELLED', label: 'Annulé' },
];

const pedStatusOptions = [
  { value: 'NOT_STARTED', label: 'Non commencé' },
  { value: 'IN_PROGRESS', label: 'En cours' },
  { value: 'COMPLETED', label: 'Terminé' },
  { value: 'ABANDONED', label: 'Abandon' },
];

const finStatusOptions = [
  { value: 'UNPAID', label: 'Impayé' },
  { value: 'PARTIALLY_PAID', label: 'Partiellement payé' },
  { value: 'PAID', label: 'Payé' },
];

export function EnrollmentForm({
  mode,
  enrollment,
  students,
  trainings,
  sessions,
}: {
  mode: 'create' | 'edit';
  enrollment?: {
    id: string;
    studentId: string;
    trainingId: string;
    trainingSessionId: string | null;
    adminStatus: string;
    pedagogicalStatus: string;
    financialStatus: string;
    totalCents: number | null;
  };
  students: { id: string; lastName: string; firstName: string }[];
  trainings: { id: string; name: string; reference: string }[];
  sessions: { id: string; trainingId: string; name: string | null; label: string }[];
}) {
  const action = mode === 'create' ? createEnrollment : updateEnrollment;
  const [state, formAction, pending] = useActionState<EnrollmentFormState, FormData>(action, {});

  const [selectedTraining, setSelectedTraining] = useState(enrollment?.trainingId ?? '');

  const trainingSessions = useMemo(
    () => sessions.filter((s) => s.trainingId === selectedTraining),
    [sessions, selectedTraining],
  );

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {enrollment && <input type="hidden" name="id" value={enrollment.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="studentId" className={labelClasses}>
            Étudiant
          </label>
          <select
            id="studentId"
            name="studentId"
            className={fieldClasses}
            defaultValue={enrollment?.studentId ?? ''}
            required
          >
            <option value="" disabled>
              Sélectionner un étudiant
            </option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.lastName} {s.firstName}
              </option>
            ))}
          </select>
          {e('studentId') && <p className={errorClasses}>{e('studentId')![0]}</p>}
        </div>

        <div>
          <label htmlFor="trainingId" className={labelClasses}>
            Formation
          </label>
          <select
            id="trainingId"
            name="trainingId"
            className={fieldClasses}
            defaultValue={enrollment?.trainingId ?? ''}
            onChange={(ev) => setSelectedTraining(ev.target.value)}
            required
          >
            <option value="" disabled>
              Sélectionner une formation
            </option>
            {trainings.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ({t.reference})
              </option>
            ))}
          </select>
          {e('trainingId') && <p className={errorClasses}>{e('trainingId')![0]}</p>}
        </div>
      </div>

      <div>
        <label htmlFor="sessionId" className={labelClasses}>
          Session (optionnel)
        </label>
        <select
          id="sessionId"
          name="sessionId"
          className={fieldClasses}
          defaultValue={enrollment?.trainingSessionId ?? ''}
        >
          <option value="">Aucune session</option>
          {trainingSessions.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name ?? s.label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label htmlFor="adminStatus" className={labelClasses}>
            Statut administratif
          </label>
          <select
            id="adminStatus"
            name="adminStatus"
            className={fieldClasses}
            defaultValue={enrollment?.adminStatus ?? 'RECEIVED'}
          >
            {adminStatusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="pedagogicalStatus" className={labelClasses}>
            Statut pédagogique
          </label>
          <select
            id="pedagogicalStatus"
            name="pedagogicalStatus"
            className={fieldClasses}
            defaultValue={enrollment?.pedagogicalStatus ?? 'NOT_STARTED'}
          >
            {pedStatusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="financialStatus" className={labelClasses}>
            Statut financier
          </label>
          <select
            id="financialStatus"
            name="financialStatus"
            className={fieldClasses}
            defaultValue={enrollment?.financialStatus ?? 'UNPAID'}
          >
            {finStatusOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label htmlFor="totalCents" className={labelClasses}>
          Montant attendu (€, optionnel)
        </label>
        <input
          id="totalCents"
          name="totalCents"
          type="number"
          min="0"
          step="0.01"
          placeholder="ex. 1200,00"
          className={fieldClasses}
          defaultValue={enrollment?.totalCents != null ? (enrollment.totalCents / 100).toString() : ''}
        />
        <p className="mt-1 text-xs text-slate-500">
          Utilisé pour calculer automatiquement le statut financier lors de l&apos;enregistrement
          d&apos;un paiement manuel.
        </p>
        {e('totalCents') && <p className={errorClasses}>{e('totalCents')![0]}</p>}
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? "Créer l'inscription" : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/enrollments">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
