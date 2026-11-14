'use client';

import { useActionState, useState } from 'react';
import Link from 'next/link';
import { createInvoice, updateInvoice, type InvoiceFormState } from '@/app/actions/billing';
import { PrimaryButton, GhostButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';
const errorClasses = 'mt-1 text-xs text-red-600';

const statusOptions = [
  { value: 'UNPAID', label: 'Impayé' },
  { value: 'PARTIALLY_PAID', label: 'Partiellement payé' },
  { value: 'PAID', label: 'Payé' },
  { value: 'LATE', label: 'En retard' },
  { value: 'REFUNDED', label: 'Remboursé' },
  { value: 'CANCELLED', label: 'Annulé' },
];

function dateInput(date?: Date | null): string {
  if (!date) return '';
  const d = new Date(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const centsToEurInput = (cents?: number | null) =>
  cents == null ? '' : (cents / 100).toFixed(2);

type Line = { description: string; quantity: string; unitPrice: string };

type InvoiceShape = {
  id: string;
  number: string;
  studentId: string | null;
  enrollmentId: string | null;
  issueDate: Date;
  dueDate: Date;
  status: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
};

export function InvoiceForm({
  mode,
  invoice,
  students,
  enrollments,
}: {
  mode: 'create' | 'edit';
  invoice?: InvoiceShape;
  students: { id: string; lastName: string; firstName: string }[];
  enrollments: {
    id: string;
    student: { lastName: string; firstName: string };
    training: { name: string };
  }[];
}) {
  const action = mode === 'create' ? createInvoice : updateInvoice;
  const [state, formAction, pending] = useActionState<InvoiceFormState, FormData>(action, {});

  const [lines, setLines] = useState<Line[]>(
    invoice
      ? invoice.lines.map((l) => ({
          description: l.description,
          quantity: String(l.quantity),
          unitPrice: centsToEurInput(l.unitPriceCents),
        }))
      : [{ description: '', quantity: '1', unitPrice: '' }],
  );

  const updateLine = (i: number, key: keyof Line, value: string) =>
    setLines((prev) => prev.map((l, idx) => (idx === i ? { ...l, [key]: value } : l)));

  const addLine = () => setLines((prev) => [...prev, { description: '', quantity: '1', unitPrice: '' }]);
  const removeLine = (i: number) => setLines((prev) => (prev.length > 1 ? prev.filter((_, idx) => idx !== i) : prev));

  const e = (name: string) => state.errors?.[name];

  return (
    <form action={formAction} className="space-y-4">
      {invoice && <input type="hidden" name="id" value={invoice.id} />}

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}
      {e('lines') && <p className={errorClasses}>{e('lines')![0]}</p>}

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="number" className={labelClasses}>
            N° de facture
          </label>
          <input
            id="number"
            name="number"
            className={fieldClasses}
            defaultValue={invoice?.number ?? ''}
            placeholder="Laisser vide pour auto-générer"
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
            defaultValue={invoice?.status ?? 'UNPAID'}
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
          <label htmlFor="issueDate" className={labelClasses}>
            Date d&apos;émission
          </label>
          <input
            id="issueDate"
            name="issueDate"
            type="date"
            className={fieldClasses}
            defaultValue={invoice ? dateInput(invoice.issueDate) : ''}
            required
          />
          {e('issueDate') && <p className={errorClasses}>{e('issueDate')![0]}</p>}
        </div>
        <div>
          <label htmlFor="dueDate" className={labelClasses}>
            Date d&apos;échéance
          </label>
          <input
            id="dueDate"
            name="dueDate"
            type="date"
            className={fieldClasses}
            defaultValue={invoice ? dateInput(invoice.dueDate) : ''}
            required
          />
          {e('dueDate') && <p className={errorClasses}>{e('dueDate')![0]}</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="studentId" className={labelClasses}>
            Étudiant
          </label>
          <select id="studentId" name="studentId" className={fieldClasses} defaultValue={invoice?.studentId ?? ''}>
            <option value="">—</option>
            {students.map((s) => (
              <option key={s.id} value={s.id}>
                {s.lastName} {s.firstName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="enrollmentId" className={labelClasses}>
            Inscription
          </label>
          <select
            id="enrollmentId"
            name="enrollmentId"
            className={fieldClasses}
            defaultValue={invoice?.enrollmentId ?? ''}
          >
            <option value="">—</option>
            {enrollments.map((en) => (
              <option key={en.id} value={en.id}>
                {en.student.lastName} {en.student.firstName} — {en.training.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className={labelClasses}>Lignes</span>
          <button
            type="button"
            onClick={addLine}
            className="text-sm font-medium text-blue-600 hover:underline"
          >
            + Ajouter une ligne
          </button>
        </div>
        <div className="space-y-2">
          {lines.map((line, i) => (
            <div key={i} className="grid grid-cols-[1fr_80px_140px_36px] items-center gap-2">
              <input
                name="lineDescription"
                className={fieldClasses}
                placeholder="Description"
                value={line.description}
                onChange={(ev) => updateLine(i, 'description', ev.target.value)}
                required
              />
              <input
                name="lineQuantity"
                type="number"
                min={1}
                className={fieldClasses}
                placeholder="Qté"
                value={line.quantity}
                onChange={(ev) => updateLine(i, 'quantity', ev.target.value)}
                required
              />
              <input
                name="lineUnitPrice"
                type="number"
                step="0.01"
                min="0"
                className={fieldClasses}
                placeholder="PU (€)"
                value={line.unitPrice}
                onChange={(ev) => updateLine(i, 'unitPrice', ev.target.value)}
                required
              />
              <button
                type="button"
                onClick={() => removeLine(i)}
                disabled={lines.length === 1}
                className="text-slate-400 hover:text-red-600 disabled:opacity-40"
                aria-label="Supprimer la ligne"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : mode === 'create' ? 'Créer la facture' : 'Enregistrer'}
        </PrimaryButton>
        <Link href="/billing">
          <GhostButton>Annuler</GhostButton>
        </Link>
      </div>
    </form>
  );
}
