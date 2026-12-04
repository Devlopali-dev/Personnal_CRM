import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { UserForm } from '@/components/user-form';
import { PageHeader } from '@/components/ui';

export default async function NewUserPage() {
  await requirePermission('admin.write');

  return (
    <>
      <PageHeader
        title="Nouvel utilisateur"
        actions={
          <Link href="/admin">
            <span className="text-sm font-medium text-blue-600 hover:underline">
              ← Retour à l&apos;administration
            </span>
          </Link>
        }
      />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <UserForm mode="create" />
      </div>
    </>
  );
}
