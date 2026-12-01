import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { archiveQuestionnaire } from '@/app/actions/questionnaires';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';

export default async function QuestionnairesPage() {
  await requirePermission('questionnaire.read');

  const [questionnaires, completedByVersion] = await Promise.all([
    prisma.questionnaire.findMany({
      orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
      take: 100,
      include: {
        versions: {
          orderBy: { versionNumber: 'desc' },
          take: 1,
          include: {
            questions: true,
            _count: { select: { responses: true } },
          },
        },
      },
    }),
    prisma.questionnaireResponse.groupBy({
      by: ['versionId'],
      where: { status: 'COMPLETED' },
      _count: { _all: true },
    }),
  ]);

  const completedMap = new Map(
    completedByVersion.map((c) => [c.versionId, c._count._all]),
  );

  return (
    <>
      <PageHeader
        title="Questionnaires"
        actions={
          <Link href="/questionnaires/new">
            <PrimaryButton>+ Nouveau questionnaire</PrimaryButton>
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-6">
        {questionnaires.map((q) => {
          const version = q.versions[0];
          const responses = version?._count.responses ?? 0;
          const completed = version ? completedMap.get(version.id) ?? 0 : 0;
          const rate = responses > 0 ? Math.round((completed / responses) * 100) : 0;
          return (
            <Card key={q.id} className="p-5">
              <div className="mb-3 flex items-center justify-between">
                <Link
                  href={`/questionnaires/${q.id}`}
                  className="font-semibold text-slate-900 hover:text-blue-600"
                >
                  {q.name}
                  {version && <span className="text-slate-400"> · v{version.versionNumber}</span>}
                </Link>
                <Badge tone={q.isArchived ? 'slate' : 'green'}>
                  {q.isArchived ? 'Archivé' : 'Actif'}
                </Badge>
              </div>

              {version ? (
                <ul className="space-y-2 divide-y divide-slate-200 text-sm text-slate-700">
                  {version.questions.map((question, i) => (
                    <li key={question.id} className="pt-2">
                      {i + 1}. {question.label}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Aucune version.</p>
              )}

              <div className="mt-3 text-sm">
                Taux de réponse :{' '}
                <span className="font-semibold text-slate-900">
                  {rate}% ({completed}/{responses})
                </span>
              </div>
              <div className="mt-3 flex gap-2">
                {!q.isArchived && (
                  <Link href={`/questionnaires/${q.id}/edit`}>
                    <GhostButton>Modifier</GhostButton>
                  </Link>
                )}
                {!q.isArchived && (
                  <form action={archiveQuestionnaire}>
                    <input type="hidden" name="id" value={q.id} />
                    <GhostButton>Archiver</GhostButton>
                  </form>
                )}
              </div>
            </Card>
          );
        })}
        {questionnaires.length === 0 && (
          <Card className="col-span-2 p-6 text-sm text-slate-500">
            Aucun questionnaire.
          </Card>
        )}
      </div>
    </>
  );
}
