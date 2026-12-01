import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { deleteSurvey } from '@/app/actions/surveys';
import { SURVEY_TRIGGER_LABELS } from '@/lib/survey-triggers';
import { Badge, GhostButton, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

export default async function SurveysPage() {
  await requirePermission('questionnaire.read');

  const surveys = await prisma.trainingSurvey.findMany({
    orderBy: { training: { name: 'asc' } },
    take: 100,
    include: {
      training: { select: { name: true, reference: true } },
      questionnaire: { select: { name: true } },
    },
  });

  return (
    <>
      <PageHeader
        title="Questionnaires formation"
        subtitle="Associez un questionnaire à une formation pour un déclencheur donné."
        actions={
          <Link href="/surveys/new">
            <PrimaryButton>+ Nouvelle association</PrimaryButton>
          </Link>
        }
      />

      <TableShell>
        <TableHead cols={['Formation', 'Questionnaire', 'Déclencheur', 'Actions']} />
        <tbody className="divide-y divide-slate-200">
          {surveys.map((s) => (
            <tr key={s.id} className="hover:bg-slate-50">
              <td className="p-3 text-sm text-slate-700">
                {s.training.name} <span className="text-slate-400">({s.training.reference})</span>
              </td>
              <td className="p-3 text-sm text-slate-700">{s.questionnaire.name}</td>
              <td className="p-3">
                <Badge tone="blue">{SURVEY_TRIGGER_LABELS[s.trigger] ?? s.trigger}</Badge>
              </td>
              <td className="p-3">
                <div className="flex gap-2">
                  <Link href={`/surveys/${s.id}/edit`}>
                    <GhostButton>Modifier</GhostButton>
                  </Link>
                  <form action={deleteSurvey}>
                    <input type="hidden" name="id" value={s.id} />
                    <GhostButton>Supprimer</GhostButton>
                  </form>
                </div>
              </td>
            </tr>
          ))}
          {surveys.length === 0 && (
            <tr>
              <td colSpan={4} className="p-6 text-center text-slate-500">
                Aucune association pour le moment.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
