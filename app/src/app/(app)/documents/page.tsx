import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, GhostButton, PageHeader, Pagination, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const PAGE_SIZE = 25;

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

export default async function DocumentsPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  await requirePermission('document.read');

  const { page: pageParam } = await searchParams;
  const currentPage = Math.max(1, Number(pageParam) || 1);

  const [total, documents] = await prisma.$transaction([
    prisma.document.count(),
    prisma.document.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (currentPage - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: {
        template: true,
        student: true,
      },
    }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <>
      <PageHeader
        title="Documents"
        actions={
          <>
            <Link href="/documents/templates">
              <GhostButton>Modèles</GhostButton>
            </Link>
            <Link href="/documents/generate">
              <PrimaryButton>+ Générer</PrimaryButton>
            </Link>
          </>
        }
      />
      <TableShell>
        <TableHead cols={['Nom', 'Type', 'Étudiant', 'Statut', 'Actions']} />
        <tbody className="divide-y divide-slate-200">
          {documents.map((d) => (
            <tr key={d.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/documents/${d.id}`} className="hover:text-blue-600 hover:underline">
                  {d.fileName}
                </Link>
              </td>
              <td className="p-3 text-slate-600">
                {d.template ? docTypeLabels[d.template.type] ?? d.template.type : '—'}
              </td>
              <td className="p-3 text-slate-600">
                {d.student ? `${d.student.lastName} ${d.student.firstName}` : '—'}
              </td>
              <td className="p-3">
                <Badge tone={docStatusLabels[d.status]?.tone ?? 'slate'}>
                  {docStatusLabels[d.status]?.label ?? d.status}
                </Badge>
              </td>
              <td className="p-3">
                <button className="text-blue-600 hover:underline">Télécharger</button>
              </td>
            </tr>
          ))}
          {documents.length === 0 && (
            <tr>
              <td colSpan={5} className="p-6 text-center text-slate-500">
                Aucun document.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        total={total}
        basePath="/documents"
        noun={total > 1 ? 'documents' : 'document'}
      />
      <Card className="mt-3 p-3 text-xs text-slate-500">
        Signature via Documenso (self-hosted) · génération depuis modèles à variables.
      </Card>
    </>
  );
}
