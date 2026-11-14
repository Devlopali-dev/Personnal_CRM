import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { archiveTemplate, unarchiveTemplate } from '@/app/actions/documents';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton } from '@/components/ui';

const typeLabels: Record<string, string> = {
  CONVENTION: 'Convention',
  CONTRACT: 'Contrat',
  CONVOCATION: 'Convocation',
  PROGRAM: 'Programme',
  ATTENDANCE_SHEET: 'Feuille de présence',
  CERTIFICATE: 'Attestation',
  COMPLETION_CERTIFICATE: 'Certificat de réalisation',
};

export default async function TemplateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission('document.read');

  const { id } = await params;

  const template = await prisma.documentTemplate.findUnique({
    where: { id },
    include: {
      documents: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });

  if (!template) notFound();

  const variables = Array.isArray(template.variables) ? (template.variables as string[]) : [];

  return (
    <>
      <PageHeader
        title={template.name}
        actions={
          <>
            {!template.isArchived && (
              <Link href={`/documents/templates/${template.id}/edit`}>
                <PrimaryButton>Modifier</PrimaryButton>
              </Link>
            )}
            {!template.isArchived && (
              <Link href={`/documents/generate?templateId=${template.id}`}>
                <PrimaryButton>Générer</PrimaryButton>
              </Link>
            )}
            {template.isArchived ? (
              <form action={unarchiveTemplate}>
                <input type="hidden" name="id" value={template.id} />
                <GhostButton>Réactiver</GhostButton>
              </form>
            ) : (
              <form action={archiveTemplate}>
                <input type="hidden" name="id" value={template.id} />
                <GhostButton>Archiver</GhostButton>
              </form>
            )}
          </>
        }
      />

      <div className="mb-4 flex items-center gap-3">
        <Badge tone={template.isArchived ? 'slate' : 'green'}>
          {template.isArchived ? 'Archivé' : 'Actif'}
        </Badge>
        <Badge tone="blue">{typeLabels[template.type] ?? template.type}</Badge>
      </div>

      <Card className="p-5">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Contenu</h2>
        <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-4 font-mono text-sm text-slate-700">
          {template.body}
        </pre>
      </Card>

      <Card className="mt-4 p-5">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">Variables</h2>
        {variables.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {variables.map((v) => (
              <Badge key={v} tone="slate">
                {'{{' + v + '}}'}
              </Badge>
            ))}
          </div>
        ) : (
          <p className="text-sm text-slate-500">Aucune variable déclarée.</p>
        )}
      </Card>

      <Card className="mt-4 p-5">
        <h2 className="mb-2 text-sm font-semibold text-slate-700">
          Documents générés ({template.documents.length})
        </h2>
        {template.documents.length > 0 ? (
          <ul className="divide-y divide-slate-200 text-sm text-slate-700">
            {template.documents.map((d) => (
              <li key={d.id} className="py-2">
                <Link
                  href={`/documents/${d.id}`}
                  className="font-medium text-slate-900 hover:text-blue-600"
                >
                  {d.fileName}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-slate-500">Aucun document généré depuis ce modèle.</p>
        )}
      </Card>
    </>
  );
}
