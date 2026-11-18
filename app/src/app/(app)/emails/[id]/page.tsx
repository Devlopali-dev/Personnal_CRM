import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { canAsync, Role } from '@/lib/rbac';
import { archiveTemplate, restoreTemplate, sendTemplateEmail } from '@/app/actions/emails';
import { Badge, Card, GhostButton, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

const statusLabels: Record<string, string> = {
  QUEUED: 'En attente',
  SENT: 'Envoyé',
  DELIVERED: 'Délivré',
  BOUNCED: 'Rejeté',
  OPENED: 'Ouvert',
  CLICKED: 'Cliqué',
  FAILED: 'Échec',
};

const toneForStatus: Record<string, 'green' | 'blue' | 'amber' | 'red' | 'slate'> = {
  QUEUED: 'slate',
  SENT: 'blue',
  DELIVERED: 'green',
  BOUNCED: 'amber',
  OPENED: 'green',
  CLICKED: 'green',
  FAILED: 'red',
};

const fmtDate = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function EmailTemplateDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission('email.read');
  const canWrite = await canAsync(user.role as Role, 'email.write');
  const { id } = await params;

  const template = await prisma.emailTemplate.findUnique({
    where: { id },
    include: {
      emailLogs: {
        orderBy: { createdAt: 'desc' },
        take: 50,
        include: { student: true },
      },
    },
  });

  if (!template) notFound();

  const students =
    canWrite && !template.isArchived
      ? await prisma.student.findMany({
          where: { isArchived: false, email: { not: null } },
          orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
          select: { id: true, lastName: true, firstName: true, email: true },
        })
      : [];

  return (
    <>
      <PageHeader
        title={template.name}
        actions={
          <>
            {canWrite && (
              <Link href={`/emails/${template.id}/edit`}>
                <PrimaryButton>Modifier</PrimaryButton>
              </Link>
            )}
            {canWrite &&
              (template.isArchived ? (
                <form action={restoreTemplate}>
                  <input type="hidden" name="id" value={template.id} />
                  <GhostButton>Restaurer</GhostButton>
                </form>
              ) : (
                <form action={archiveTemplate}>
                  <input type="hidden" name="id" value={template.id} />
                  <GhostButton>Archiver</GhostButton>
                </form>
              ))}
          </>
        }
      />

      <div className="grid gap-4 md:grid-cols-2">
        <Card className="p-5">
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between">
              <dt className="text-slate-500">Objet</dt>
              <dd className="font-medium text-slate-900">{template.subject}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Statut</dt>
              <dd>
                <Badge tone={template.isArchived ? 'slate' : 'green'}>
                  {template.isArchived ? 'Archivé' : 'Actif'}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Variables</dt>
              <dd className="font-medium text-slate-900">
                {Array.isArray(template.variables) && template.variables.length > 0
                  ? template.variables.join(', ')
                  : '—'}
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-slate-500">Créé le</dt>
              <dd className="font-medium text-slate-900">{fmtDate(template.createdAt)}</dd>
            </div>
          </dl>
        </Card>

        <Card className="p-5">
          <h2 className="mb-2 text-sm font-semibold text-slate-500">Corps de l&apos;email</h2>
          <pre className="whitespace-pre-wrap text-sm text-slate-700">{template.body}</pre>
        </Card>
      </div>

      {canWrite && !template.isArchived && (
        <Card className="mt-4 p-5">
          <h2 className="mb-2 text-sm font-semibold text-slate-500">Envoyer un test</h2>
          <form action={sendTemplateEmail} className="flex items-end gap-3">
            <input type="hidden" name="templateId" value={template.id} />
            <div className="flex-1">
              <label htmlFor="studentId" className="mb-1 block text-sm font-medium text-slate-700">
                Étudiant destinataire
              </label>
              <select
                id="studentId"
                name="studentId"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
                required
              >
                <option value="" disabled>
                  Choisir…
                </option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.lastName} {s.firstName} — {s.email}
                  </option>
                ))}
              </select>
            </div>
            <PrimaryButton>Envoyer</PrimaryButton>
          </form>
        </Card>
      )}

      <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-500">Journal des envois</h2>
      <TableShell>
        <TableHead cols={['Date', 'Destinataire', 'Objet', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {template.emailLogs.map((l) => (
            <tr key={l.id} className="hover:bg-slate-50">
              <td className="whitespace-nowrap p-3 text-xs text-slate-500">{fmtDate(l.createdAt)}</td>
              <td className="p-3 text-slate-700">
                {l.student ? `${l.student.lastName} ${l.student.firstName}` : l.toEmail}
                {l.toEmail && <span className="ml-1 text-xs text-slate-400">({l.toEmail})</span>}
              </td>
              <td className="max-w-[20rem] truncate p-3 text-slate-600" title={l.subject}>
                {l.subject}
              </td>
              <td className="p-3">
                <Badge tone={toneForStatus[l.status] ?? 'slate'}>
                  {statusLabels[l.status] ?? l.status}
                </Badge>
              </td>
            </tr>
          ))}
          {template.emailLogs.length === 0 && (
            <tr>
              <td colSpan={4} className="p-6 text-center text-slate-500">
                Aucun envoi avec ce modèle.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
