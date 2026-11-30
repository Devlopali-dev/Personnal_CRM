'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { syncThriveCart } from '@/app/actions/thrivecart';

export function ThriveCartSyncButton() {
  const [pending, startTransition] = useTransition();
  const router = useRouter();

  return (
    <form
      action={() =>
        startTransition(async () => {
          const result = await syncThriveCart();
          if (result.ok) {
            router.refresh();
          } else if (result.error) {
            alert(result.error);
          }
        })
      }
    >
      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {pending ? 'Synchronisation…' : 'Synchroniser'}
      </button>
    </form>
  );
}
