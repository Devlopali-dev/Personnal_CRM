import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { archiveTemplate } from '@/app/actions/documents';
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

export default async function TemplatesPage() {
  await requirePermission('document.read');

  const templates = await prisma.documentTemplate.findMany({
    orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { documents: true } } },
  });

  return (
    <>
      <PageHeader
        title="Modèles de documents"
        actions={
          <>
            <Link href="/documents/templates/new">
              <PrimaryButton>+ Nouveau modèle</PrimaryButton>
            </Link>
            <Link href="/documents">
              <GhostButton>← Documents générés</GhostButton>
            </Link>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-6">
        {templates.map((t) => (
          <Card key={t.id} className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <Link
                href={`/documents/templates/${t.id}`}
                className="font-semibold text-slate-900 hover:text-blue-600"
              >
                {t.name}
              </Link>
              <Badge tone={t.isArchived ? 'slate' : 'green'}>
                {t.isArchived ? 'Archivé' : 'Actif'}
              </Badge>
            </div>
            <p className="text-sm text-slate-600">
              <span className="text-slate-400">{typeLabels[t.type] ?? t.type}</span> ·{' '}
              {t._count.documents} document{t._count.documents > 1 ? 's' : ''} généré
              {t._count.documents > 1 ? 's' : ''}
            </p>
            {Array.isArray(t.variables) && (t.variables as string[]).length > 0 && (
              <p className="mt-2 text-xs text-slate-500">
                Variables : {(t.variables as string[]).join(', ')}
              </p>
            )}
            <div className="mt-3 flex gap-2">
              {!t.isArchived && (
                <>
                  <Link href={`/documents/templates/${t.id}/edit`}>
                    <GhostButton>Modifier</GhostButton>
                  </Link>
                  <Link href={`/documents/generate?templateId=${t.id}`}>
                    <GhostButton>Générer</GhostButton>
                  </Link>
                </>
              )}
              {!t.isArchived && (
                <form action={archiveTemplate}>
                  <input type="hidden" name="id" value={t.id} />
                  <GhostButton>Archiver</GhostButton>
                </form>
              )}
            </div>
          </Card>
        ))}
        {templates.length === 0 && (
          <Card className="col-span-2 p-6 text-sm text-slate-500">Aucun modèle.</Card>
        )}
      </div>
    </>
  );
}
