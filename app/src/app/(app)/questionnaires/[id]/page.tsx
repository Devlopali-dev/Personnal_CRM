import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { archiveQuestionnaire, unarchiveQuestionnaire } from '@/app/actions/questionnaires';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';

const typeLabels: Record<string, string> = {
  FREE_TEXT: 'Texte libre',
  SHORT_ANSWER: 'Réponse courte',
  SINGLE_CHOICE: 'Choix unique',
  MULTIPLE_CHOICE: 'Choix multiple',
  YES_NO: 'Oui / Non',
  RATING: 'Note ★',
  SATISFACTION_SCALE: 'Échelle de satisfaction',
  NUMERIC_SCALE: 'Échelle numérique',
};

export default async function QuestionnaireDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('questionnaire.read');

  const { id } = await params;

  const questionnaire = await prisma.questionnaire.findUnique({
    where: { id },
    include: {
      versions: {
        orderBy: { versionNumber: 'desc' },
        take: 1,
        include: { questions: { orderBy: { order: 'asc' } }, responses: true },
      },
    },
  });

  if (!questionnaire) notFound();

  const version = questionnaire.versions[0];
  const responses = version?.responses ?? [];
  const completed = responses.filter((r) => r.status === 'COMPLETED').length;
  const rate = responses.length > 0 ? Math.round((completed / responses.length) * 100) : 0;

  return (
    <>
      <PageHeader
        title={`${questionnaire.name}${version ? ` · v${version.versionNumber}` : ''}`}
        actions={
          <>
            <Link href={`/questionnaires/${questionnaire.id}/edit`}>
              <PrimaryButton>Modifier</PrimaryButton>
            </Link>
            {questionnaire.isArchived ? (
              <form action={unarchiveQuestionnaire}>
                <input type="hidden" name="id" value={questionnaire.id} />
                <GhostButton>Réactiver</GhostButton>
              </form>
            ) : (
              <form action={archiveQuestionnaire}>
                <input type="hidden" name="id" value={questionnaire.id} />
                <GhostButton>Archiver</GhostButton>
              </form>
            )}
          </>
        }
      />

      {questionnaire.description && (
        <p className="mb-4 text-sm text-slate-600">{questionnaire.description}</p>
      )}

      <Card className="p-5">
        <div className="mb-3 flex items-center justify-between">
          <Badge tone={questionnaire.isArchived ? 'slate' : 'green'}>
            {questionnaire.isArchived ? 'Archivé' : 'Actif'}
          </Badge>
          <span className="text-sm text-slate-500">
            Taux de réponse : {rate}% ({completed}/{responses.length})
          </span>
        </div>

        {version ? (
          <ul className="space-y-2 divide-y divide-slate-200 text-sm text-slate-700">
            {version.questions.map((question, i) => (
              <li key={question.id} className="flex items-center justify-between pt-2">
                <span>
                  {i + 1}. {question.label}
                </span>
                <span className="text-xs text-slate-400">
                  {typeLabels[question.type] ?? question.type}
                  {question.required ? ' · obligatoire' : ''}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Aucune version.</p>
        )}
      </Card>
    </>
  );
}
