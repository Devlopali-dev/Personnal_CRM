import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { StudentResponseForm } from '@/components/student-response-form';

type Params = { params: Promise<{ token: string }> };

export default function RespondPage({ params }: Params) {
  return (
    <main className="flex min-h-full items-start justify-center bg-slate-100 py-10">
      <div className="w-full max-w-2xl px-4">
        <Suspense fallback={<p className="text-slate-500">Chargement du questionnaire…</p>}>
          <RespondContent params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function RespondContent({ params }: Params) {
  const { token } = await params;

  const response = await prisma.questionnaireResponse.findUnique({
    where: { secureToken: token },
    include: {
      student: { select: { firstName: true, lastName: true } },
      version: {
        include: {
          questionnaire: true,
          questions: { orderBy: { order: 'asc' } },
        },
      },
    },
  });

  if (!response) notFound();

  return (
    <StudentResponseForm
      token={token}
      questionnaireName={response.version.questionnaire.name}
      studentName={`${response.student.firstName} ${response.student.lastName}`}
      completed={response.status === 'COMPLETED'}
      questions={response.version.questions}
    />
  );
}
