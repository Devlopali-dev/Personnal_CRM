import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, GhostButton, PageHeader } from '@/components/ui';
import { SignatureForm } from '@/components/signature-form';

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

const signatureStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  PENDING: { label: 'En attente', tone: 'slate' },
  SENT: { label: 'Envoyé', tone: 'blue' },
  SIGNED: { label: 'Signé', tone: 'green' },
  REJECTED: { label: 'Refusé', tone: 'red' },
  EXPIRED: { label: 'Expiré', tone: 'amber' },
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
    include: {
      template: true,
      student: true,
      signatures: { orderBy: { createdAt: 'asc' } },
    },
  });

  if (!document) notFound();

  const canRequest = document.status === 'GENERATED' && Boolean(document.template);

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
        <h2 className="mb-3 font-semibold text-slate-900">Signatures</h2>
        {document.signatures.length > 0 ? (
          <ul className="divide-y divide-slate-200">
            {document.signatures.map((s) => (
              <li key={s.id} data-id={s.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium text-slate-900">{s.signerEmail}</p>
                  <p className="text-xs text-slate-500">
                    {s.signerName ?? '—'}
                    {s.signedAt ? ` · signé le ${s.signedAt.toLocaleDateString('fr-FR')}` : ''}
                  </p>
                </div>
                <Badge tone={signatureStatusLabels[s.status]?.tone ?? 'slate'}>
                  {signatureStatusLabels[s.status]?.label ?? s.status}
                </Badge>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Aucune signature demandée.</p>
        )}
      </Card>

      {canRequest && (
        <Card className="mt-4 p-5">
          <h2 className="mb-3 font-semibold text-slate-900">Envoyer pour signature</h2>
          <div className="max-w-sm">
            <SignatureForm
              documentId={document.id}
              defaultEmail={document.student?.email ?? undefined}
            />
          </div>
        </Card>
      )}
    </>
  );
}
