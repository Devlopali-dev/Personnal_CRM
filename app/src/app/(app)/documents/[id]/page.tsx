import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, GhostButton, PageHeader } from '@/components/ui';

const docTypeLabels: Record<string, string> = {
  CONVENTION: 'Convention',
  CONTRACT: 'Contrat',
  CONVOCATION: 'Convocation',
  PROGRAM: 'Programme',
  ATTENDANCE_SHEET: 'Feuille de présence',
  CERTIFICATE: 'Attestation',
  COMPLETION_CERTIFICATE: 'Certificat de réalisation',
};

const docStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  GENERATED: { label: 'Généré', tone: 'blue' },
  PENDING_SIGNATURE: { label: 'À signer', tone: 'amber' },
  SIGNED: { label: '✓ Signé', tone: 'green' },
  ARCHIVED: { label: 'Archivé', tone: 'slate' },
  ERROR: { label: 'Erreur', tone: 'red' },
};

export default async function DocumentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('document.read');

  const { id } = await params;

  const document = await prisma.document.findUnique({
    where: { id },
    include: { template: true, student: true },
  });

  if (!document) notFound();

  return (
    <>
      <PageHeader
        title={document.fileName}
        actions={
          <Link href="/documents">
            <GhostButton>← Tous les documents</GhostButton>
          </Link>
        }
      />
      <Card className="p-5">
        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-slate-500">Type</dt>
            <dd className="font-medium text-slate-900">
              {document.template
                ? docTypeLabels[document.template.type] ?? document.template.type
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Statut</dt>
            <dd>
              <Badge tone={docStatusLabels[document.status]?.tone ?? 'slate'}>
                {docStatusLabels[document.status]?.label ?? document.status}
              </Badge>
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Étudiant</dt>
            <dd className="font-medium text-slate-900">
              {document.student
                ? `${document.student.lastName} ${document.student.firstName}`
                : '—'}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Modèle</dt>
            <dd className="font-medium text-slate-900">
              {document.template ? (
                <Link
                  href={`/documents/templates/${document.template.id}`}
                  className="hover:text-blue-600 hover:underline"
                >
                  {document.template.name}
                </Link>
              ) : (
                '—'
              )}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Version</dt>
            <dd className="font-medium text-slate-900">v{document.version}</dd>
          </div>
          <div>
            <dt className="text-slate-500">MIME</dt>
            <dd className="font-medium text-slate-900">{document.mimeType}</dd>
          </div>
        </dl>
      </Card>
      <Card className="mt-4 p-5">
        <p className="text-xs text-slate-500">
          Génération depuis modèles à variables · signature via Documenso (self-hosted) hors scope
          V1.
        </p>
      </Card>
    </>
  );
}
