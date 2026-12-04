import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { UserForm } from '@/components/user-form';
import { PageHeader } from '@/components/ui';

export default async function EditUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('admin.write');

  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: { id: true, email: true, name: true, role: true, isActive: true },
  });

  if (!user) notFound();

  return (
    <>
      <PageHeader
        title="Modifier l’utilisateur"
        actions={
          <Link href="/admin">
            <span className="text-sm font-medium text-blue-600 hover:underline">
              ← Retour à l&apos;administration
            </span>
          </Link>
        }
      />
      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <UserForm mode="edit" user={user} />
      </div>
    </>
  );
}
