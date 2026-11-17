'use client';

import { useActionState } from 'react';
import { updateRolePermissions, type RolePermissionFormState } from '@/app/actions/rbac';
import type { PermissionGroup, Permission, Role } from '@/lib/rbac-catalog';
import { PrimaryButton } from '@/components/ui';

const checkboxClasses = 'h-4 w-4 rounded border-slate-300 text-blue-600';

export function RolePermissionsForm({
  role,
  roleLabel,
  groups,
  initial,
}: {
  role: Role;
  roleLabel: string;
  groups: readonly PermissionGroup[];
  initial: readonly Permission[];
}) {
  const [state, formAction, pending] = useActionState<RolePermissionFormState, FormData>(
    updateRolePermissions,
    {},
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="role" value={role} />

      {state.formError && (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{state.formError}</p>
      )}

      <div className="space-y-4">
        {groups.map((group) => (
          <fieldset key={group.label}>
            <legend className="mb-1 text-sm font-medium text-slate-700">{group.label}</legend>
            <div className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              {group.permissions.map((p) => (
                <label
                  key={p.permission}
                  className="flex items-center gap-2 text-sm text-slate-700"
                >
                  <input
                    type="checkbox"
                    name="permission"
                    value={p.permission}
                    className={checkboxClasses}
                    defaultChecked={initial.includes(p.permission as Permission)}
                  />
                  {p.label}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      <div className="flex gap-2 pt-2">
        <PrimaryButton>
          {pending ? 'Enregistrement…' : `Enregistrer le rôle ${roleLabel}`}
        </PrimaryButton>
      </div>
    </form>
  );
}
