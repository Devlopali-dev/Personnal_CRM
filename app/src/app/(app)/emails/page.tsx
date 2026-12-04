import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';
import { fmtDateTimeShort as fmtDate } from '@/lib/dates';
import { isEmailProviderConfigured } from '@/lib/email';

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

export default async function EmailsPage() {
  await requirePermission('email.read');

  const providerConfigured = await isEmailProviderConfigured();

  const [templates, logs] = await Promise.all([
    prisma.emailTemplate.findMany({
      orderBy: [{ isArchived: 'asc' }, { name: 'asc' }],
      take: 100,
      include: { _count: { select: { emailLogs: true } } },
    }),
    prisma.emailLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: { template: true, student: true },
    }),
  ]);

  return (
    <>
      <PageHeader
        title="Emails"
        subtitle="Modèles d'emails et journal des envois."
        actions={
          <Link href="/emails/new">
            <PrimaryButton>+ Nouveau modèle</PrimaryButton>
          </Link>
        }
      />

      <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-500">Modèles</h2>
      <TableShell>
        <TableHead cols={['Modèle', 'Objet', 'Variables', 'Envois', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {templates.map((t) => (
            <tr key={t.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">
                <Link href={`/emails/${t.id}`} className="hover:text-blue-600 hover:underline">
                  {t.name}
                </Link>
              </td>
              <td className="p-3 text-slate-600">{t.subject}</td>
              <td className="p-3 text-slate-600">
                {Array.isArray(t.variables) ? t.variables.length : 0}
              </td>
              <td className="p-3 text-slate-600">{t._count.emailLogs}</td>
              <td className="p-3">
                <Badge tone={t.isArchived ? 'slate' : 'green'}>
                  {t.isArchived ? 'Archivé' : 'Actif'}
                </Badge>
              </td>
            </tr>
          ))}
          {templates.length === 0 && (
            <tr>
              <td colSpan={5} className="p-6 text-center text-slate-500">
                Aucun modèle d&apos;email.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>

      <h2 className="mb-2 mt-6 text-sm font-semibold text-slate-500">Derniers envois</h2>
      <TableShell>
        <TableHead cols={['Date', 'Destinataire', 'Objet', 'Modèle', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {logs.map((l) => (
            <tr key={l.id} className="hover:bg-slate-50">
              <td className="whitespace-nowrap p-3 text-xs text-slate-500">{fmtDate(l.createdAt)}</td>
              <td className="p-3 text-slate-700">
                {l.student ? `${l.student.lastName} ${l.student.firstName}` : l.toEmail}
              </td>
              <td className="max-w-[16rem] truncate p-3 text-slate-600" title={l.subject}>
                {l.subject}
              </td>
              <td className="p-3">
                {l.template ? (
                  <Link
                    href={`/emails/${l.template.id}`}
                    className="text-blue-600 hover:underline"
                  >
                    {l.template.name}
                  </Link>
                ) : (
                  '—'
                )}
              </td>
              <td className="p-3">
                <Badge tone={toneForStatus[l.status] ?? 'slate'}>
                  {statusLabels[l.status] ?? l.status}
                </Badge>
              </td>
            </tr>
          ))}
          {logs.length === 0 && (
            <tr>
              <td colSpan={5} className="p-6 text-center text-slate-500">
                Aucun envoi pour le moment.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>

      <Card className="mt-3 p-3 text-xs text-slate-500">
        {providerConfigured
          ? 'Envoi réel via Resend — les statuts de livraison (délivré, rejeté, ouvert, cliqué) sont mis à jour par le webhook.'
          : 'Envois simulés (statut « Envoyé » enregistré dans le journal) — configurez RESEND_API_KEY pour activer l\'envoi réel.'}
      </Card>
    </>
  );
}
