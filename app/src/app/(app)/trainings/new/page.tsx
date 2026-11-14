import Link from 'next/link';
import { Card, PageHeader } from '@/components/ui';
import { TrainingForm } from '@/components/training-form';

export default function NewTrainingPage() {
  return (
    <>
      <Link href="/trainings" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader title="Nouvelle formation" />
      <Card className="max-w-2xl p-6">
        <TrainingForm mode="create" />
      </Card>
    </>
  );
}
