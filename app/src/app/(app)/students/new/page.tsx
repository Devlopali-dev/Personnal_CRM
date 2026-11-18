import Link from 'next/link';
import { Card, PageHeader } from '@/components/ui';
import { prisma } from '@/lib/db';
import { StudentForm } from '@/components/student-form';

export default async function NewStudentPage() {
  const companies = await prisma.company.findMany({
    where: { isArchived: false },
    orderBy: { name: 'asc' },
    select: { id: true, name: true },
  });

  return (
    <>
      <Link href="/students" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader title="Nouvel étudiant" />
      <Card className="max-w-2xl p-6">
        <StudentForm mode="create" companies={companies} />
      </Card>
    </>
  );
}
