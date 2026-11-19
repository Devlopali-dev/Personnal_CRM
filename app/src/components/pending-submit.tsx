'use client';

import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';

type Tone = 'primary' | 'ghost';

const classes: Record<Tone, string> = {
  primary: 'rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700',
  ghost: 'rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50',
};

export function PendingSubmit({
  pendingText,
  tone = 'ghost',
  children,
}: {
  pendingText: string;
  tone?: Tone;
  children: ReactNode;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={classes[tone]} disabled={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
