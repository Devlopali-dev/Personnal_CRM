import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { archiveQuestionnaire, unarchiveQuestionnaire } from '@/app/actions/questionnaires';
import { sendQuestionnaire } from '@/app/actions/questionnaire-responses';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';
import { fmtDateTimeShort as fmtDate } from '@/lib/dates';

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

const statusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  TO_SEND: { label: 'À envoyer', tone: 'slate' },
  SENT: { label: 'Envoyé', tone: 'blue' },
  VIEWED: { label: 'Vu', tone: 'amber' },
  COMPLETED: { label: 'Complété', tone: 'green' },
  EXPIRED: { label: 'Expiré', tone: 'red' },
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
        include: {
          questions: { orderBy: { order: 'asc' } },
          responses: {
            orderBy: { createdAt: 'desc' },
            take: 200,
            include: { student: { select: { id: true, firstName: true, lastName: true } } },
          },
        },
      },
    },
  });

  if (!questionnaire) notFound();

  const version = questionnaire.versions[0];
  const responses = version?.responses ?? [];

  const [responseCounts, completedCount, students] = await Promise.all([
    version
      ? prisma.questionnaireResponse.groupBy({
          by: ['status'],
          where: { versionId: version.id },
          _count: { _all: true },
        })
      : Promise.resolve([]),
    version
      ? prisma.questionnaireResponse.count({
          where: { versionId: version.id, status: 'COMPLETED' },
        })
      : Promise.resolve(0),
    prisma.student.findMany({
      where: { isArchived: false },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      take: 200,
      select: { id: true, firstName: true, lastName: true },
    }),
  ]);

  const totalResponses = responseCounts.reduce((s, c) => s + c._count._all, 0);
  const rate = totalResponses > 0 ? Math.round((completedCount / totalResponses) * 100) : 0;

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

      <div className="mb-6 flex items-center justify-between">
        <Badge tone={questionnaire.isArchived ? 'slate' : 'green'}>
          {questionnaire.isArchived ? 'Archivé' : 'Actif'}
        </Badge>
        <span className="text-sm text-slate-500">
          Taux de réponse : {rate}% ({completedCount}/{totalResponses})
        </span>
      </div>

      <Card className="p-5">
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

      {version && (
        <>
          <h2 className="mt-8 mb-3 text-lg font-bold text-slate-900">Envoyer aux étudiants</h2>
          <Card className="p-5">
            {students.length > 0 ? (
              <form action={sendQuestionnaire} className="space-y-4">
                <input type="hidden" name="questionnaireId" value={questionnaire.id} />
                <div className="grid max-h-64 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
                  {students.map((s) => (
                    <label
                      key={s.id}
                      className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <input
                        type="checkbox"
                        name="studentIds"
                        value={s.id}
                        className="accent-blue-600"
                      />
                      {s.lastName}, {s.firstName}
                    </label>
                  ))}
                </div>
                <PrimaryButton>Envoyer le questionnaire</PrimaryButton>
              </form>
            ) : (
              <p className="text-sm text-slate-500">Aucun étudiant actif.</p>
            )}
          </Card>

          <h2 className="mt-8 mb-3 text-lg font-bold text-slate-900">Réponses</h2>
          {responses.length > 0 ? (
            <Card className="overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-slate-500">
                  <tr>
                    {['Étudiant', 'Statut', 'Envoyé', 'Vu', 'Complété', 'Lien'].map((c) => (
                      <th key={c} className="p-3 font-medium">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {responses.map((r) => {
                    const s = statusLabels[r.status] ?? { label: r.status, tone: 'slate' };
                    return (
                      <tr key={r.id} className="hover:bg-slate-50">
                        <td className="p-3 font-medium text-slate-900">
                          {r.student.lastName}, {r.student.firstName}
                        </td>
                        <td className="p-3">
                          <Badge tone={s.tone}>{s.label}</Badge>
                        </td>
                        <td className="p-3 text-xs text-slate-500">{fmtDate(r.sentAt)}</td>
                        <td className="p-3 text-xs text-slate-500">{fmtDate(r.viewedAt)}</td>
                        <td className="p-3 text-xs text-slate-500">{fmtDate(r.completedAt)}</td>
                        <td className="max-w-[16rem] truncate p-3">
                          <a
                            href={`/repondre/${r.secureToken}`}
                            target="_blank"
                            className="text-xs text-blue-600 hover:underline"
                          >
                            {`/repondre/${r.secureToken.slice(0, 8)}…`}
                          </a>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          ) : (
            <p className="text-sm text-slate-500">
              Aucune réponse. Envoyez le questionnaire pour inviter des étudiants.
            </p>
          )}
        </>
      )}
    </>
  );
}
