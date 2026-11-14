import Link from 'next/link';
import { Card, PageHeader } from '@/components/ui';
import { StudentForm } from '@/components/student-form';

export default function NewStudentPage() {
  return (
    <>
      <Link href="/students" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader title="Nouvel étudiant" />
      <Card className="max-w-2xl p-6">
        <StudentForm mode="create" />
      </Card>
    </>
  );
}
