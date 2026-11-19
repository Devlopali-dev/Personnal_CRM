import Link from 'next/link';
import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { Badge, Card, PageHeader, TableShell, TableHead } from '@/components/ui';

const actionLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  create: { label: 'Création', tone: 'green' },
  update: { label: 'Modification', tone: 'blue' },
  delete: { label: 'Suppression', tone: 'red' },
  deactivate: { label: 'Désactivation', tone: 'amber' },
  activate: { label: 'Réactivation', tone: 'green' },
  archive: { label: 'Archivage', tone: 'amber' },
  restore: { label: 'Restauration', tone: 'green' },
  cancel: { label: 'Annulation', tone: 'red' },
  uncancel: { label: 'Réactivation', tone: 'green' },
  generate: { label: 'Génération', tone: 'blue' },
  send: { label: 'Envoi', tone: 'blue' },
  view: { label: 'Consultation', tone: 'amber' },
  complete: { label: 'Complétion', tone: 'green' },
};

const entityLabels: Record<string, string> = {
  User: 'Utilisateur',
  Role: 'Rôle',
  ImprovementAction: 'Action qualité',
  Student: 'Étudiant',
  Company: 'Entreprise',
  Training: 'Formation',
  TrainingSession: 'Session',
  WaitlistEntry: 'Liste d’attente',
  Enrollment: 'Inscription',
  FundingApplication: 'Dossier financement',
  FundingOrganization: 'Organisme financeur',
  Invoice: 'Facture',
  Payment: 'Paiement',
  Questionnaire: 'Questionnaire',
  QuestionnaireResponse: 'Réponse questionnaire',
  TrainingSurvey: 'Questionnaire de formation',
  DocumentTemplate: 'Modèle de document',
  Document: 'Document',
  CommunicationReference: 'Référence de communication',
  EmailTemplate: 'Modèle d\u2019email',
  EmailLog: 'Envoi d\u2019email',
  ExternalIntegration: 'Intégration',
  WebhookDelivery: 'Tentative de webhook',
  Task: 'Tâche technique',
  Notification: 'Notification',
};

const fmtDate = (d: Date) =>
  d.toLocaleString('fr-FR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export default async function AuditPage() {
  await requirePermission('admin.read');

  const logs = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: { user: { select: { name: true, email: true } } },
  });

  return (
    <>
      <PageHeader
        title="Journal d'audit"
        subtitle="Trace des actions effectuées dans l'application (Qualiopi)."
        actions={
          <Link href="/admin">
            <span className="text-sm font-medium text-blue-600 hover:underline">
              ← Retour à l&apos;administration
            </span>
          </Link>
        }      />

      <Card className="p-0">
        <TableShell>
          <TableHead cols={['Date', 'Acteur', 'Action', 'Entité', 'Identifiant', 'Détails']} />
          <tbody className="divide-y divide-slate-200">
            {logs.map((log) => {
              const a = actionLabels[log.action];
              const details = log.newValues as Record<string, unknown> | null;
              return (
                <tr key={log.id} className="align-top hover:bg-slate-50">
                  <td className="whitespace-nowrap p-3 text-xs text-slate-500">
                    {fmtDate(log.createdAt)}
                  </td>
                  <td className="p-3 text-sm text-slate-700">
                    {log.user?.name ?? log.user?.email ?? '—'}
                  </td>
                  <td className="p-3">
                    <Badge tone={a?.tone ?? 'slate'}>{a?.label ?? log.action}</Badge>
                  </td>
                  <td className="p-3 text-sm text-slate-700">
                    {entityLabels[log.entityType] ?? log.entityType}
                  </td>
                  <td className="max-w-[12rem] truncate p-3 text-xs text-slate-500" title={log.entityId}>
                    {log.entityId}
                  </td>
                  <td className="max-w-[18rem] p-3 text-xs text-slate-500">
                    {details ? JSON.stringify(details) : '—'}
                  </td>
                </tr>
              );
            })}
            {logs.length === 0 && (
              <tr>
                <td colSpan={6} className="p-6 text-center text-slate-500">
                  Aucune entrée d&apos;audit pour le moment.
                </td>
              </tr>
            )}
          </tbody>
        </TableShell>
      </Card>
    </>
  );
}
