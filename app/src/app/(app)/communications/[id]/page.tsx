import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { deleteReference } from '@/app/actions/communications';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';

const commTypeLabels: Record<string, string> = {
  PRIVATE_MESSAGE: 'Message privé',
  STUDENT_CHANNEL: 'Canal étudiant',
  TRAINING_CHANNEL: 'Canal formation',
  SESSION_CHANNEL: 'Canal session',
};

const toneForType: Record<string, 'green' | 'blue' | 'amber' | 'slate'> = {
  PRIVATE_MESSAGE: 'slate',
  STUDENT_CHANNEL: 'green',
  TRAINING_CHANNEL: 'blue',
  SESSION_CHANNEL: 'amber',
};

export default async function ReferenceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('communication.read');

  const { id } = await params;

  const reference = await prisma.communicationReference.findUnique({
    where: { id },
    include: {
      students: { include: { student: true } },
      trainings: { include: { training: true } },
      sessions: { include: { session: true } },
      enrollments: { include: { enrollment: { include: { student: true } } } },
    },
  });

  if (!reference) notFound();

  const linked = {
    student: reference.students[0]?.student
      ? `${reference.students[0].student.lastName} ${reference.students[0].student.firstName}`
      : null,
    training: reference.trainings[0]?.training.name ?? null,
    session: reference.sessions[0]?.session.name ?? null,
    enrollment: reference.enrollments[0]?.enrollment.student
      ? `${reference.enrollments[0].enrollment.student.lastName} ${reference.enrollments[0].enrollment.student.firstName}`
      : null,
  };

  return (
    <>
      <PageHeader
        title={reference.name}
        actions={
          <>
            <Link href={`/communications/${reference.id}/edit`}>
              <PrimaryButton>Modifier</PrimaryButton>
            </Link>
            <form action={deleteReference}>
              <input type="hidden" name="id" value={reference.id} />
              <GhostButton>Supprimer</GhostButton>
            </form>
          </>
        }
      />

      <Card className="p-5">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Type</dt>
            <dd>
              <Badge tone={toneForType[reference.type] ?? 'slate'}>
                {commTypeLabels[reference.type] ?? reference.type}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Lien</dt>
            <dd>
              <a
                href={reference.url}
                target="_blank"
                rel="noreferrer"
                className="text-blue-600 hover:underline"
              >
                Ouvrir dans Mattermost ↗
              </a>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Lié à</dt>
            <dd className="font-medium text-slate-900">
              {linked.student ?? linked.training ?? linked.session ?? linked.enrollment ?? '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">ID externe</dt>
            <dd className="font-medium text-slate-900">{reference.externalId ?? '—'}</dd>
          </div>
        </dl>
        {reference.description && (
          <p className="mt-4 border-t border-slate-200 pt-3 text-sm text-slate-600">
            {reference.description}
          </p>
        )}
      </Card>
      <Card className="mt-4 p-5">
        <p className="text-xs text-slate-500">
          Référence uniquement (nom + URL) — pas de duplication du contenu. Aucune API Mattermost en
          V1.
        </p>
      </Card>
    </>
  );
}
