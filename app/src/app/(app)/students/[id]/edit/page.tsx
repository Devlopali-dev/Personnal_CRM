import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { Card, PageHeader } from '@/components/ui';
import { StudentForm } from '@/components/student-form';

export default async function EditStudentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const student = await prisma.student.findUnique({ where: { id } });

  if (!student) notFound();

  return (
    <>
      <Link href={`/students/${student.id}`} className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader
        title={`Modifier — ${student.firstName} ${student.lastName.toUpperCase()}`}
      />
      <Card className="max-w-2xl p-6">
        <StudentForm
          mode="edit"
          student={{
            id: student.id,
            firstName: student.firstName,
            lastName: student.lastName,
            email: student.email,
            phone: student.phone,
            address: student.address,
            postalCode: student.postalCode,
            city: student.city,
            jobTitle: student.jobTitle,
            internalNotes: student.internalNotes,
          }}
        />
      </Card>
    </>
  );
}
