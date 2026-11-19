import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/db';
import { archiveStudent, restoreStudent } from '@/app/actions/students';
import { getCurrentUser } from '@/lib/auth';
import { canAsync, Role } from '@/lib/rbac';
import { Badge, Card, PageHeader } from '@/components/ui';
import { fmtDate } from '@/lib/dates';

const adminStatusLabels: Record<string, { label: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'slate' }> = {
  RECEIVED: { label: 'Reçu', tone: 'blue' },
  INCOMPLETE: { label: 'Incomplet', tone: 'red' },
  AWAITING_FUNDING: { label: 'En attente financement', tone: 'amber' },
  VALIDATED: { label: 'Validé', tone: 'green' },
  IN_PROGRESS: { label: 'En cours', tone: 'blue' },
  COMPLETED: { label: 'Terminé', tone: 'slate' },
  CANCELLED: { label: 'Annulé', tone: 'red' },
};

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [student, user] = await Promise.all([
    prisma.student.findUnique({
      where: { id },
      include: {
        company: true,
        enrollments: {
          orderBy: { createdAt: 'desc' },
          include: {
            training: true,
            payments: true,
          },
        },
        documents: true,
      },
    }),
    getCurrentUser(),
  ]);

  if (!student) notFound();

  const canViewCompany = !!user && (await canAsync(user.role as Role, 'company.read'));

  const enrollment = student.enrollments[0];
  const admin = enrollment ? adminStatusLabels[enrollment.adminStatus] : undefined;
  const payments = enrollment?.payments ?? [];

  return (
    <>
      <Link href="/students" className="mb-1 block text-sm text-blue-600 hover:underline">
        ← Retour
      </Link>
      <PageHeader
        title={`${student.firstName} ${student.lastName.toUpperCase()}`}
        subtitle={[
          student.email,
          student.phone,
          student.company?.name,
          student.jobTitle,
        ]
          .filter(Boolean)
          .join(' · ')}
        actions={
          <>
            <Link
              href={`/students/${student.id}/edit`}
              className="rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Modifier
            </Link>
            {student.isArchived ? (
              <form action={restoreStudent}>
                <input type="hidden" name="id" value={student.id} />
                <button
                  type="submit"
                  className="rounded-lg border px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Restaurer
                </button>
              </form>
            ) : (
              <form action={archiveStudent}>
                <input type="hidden" name="id" value={student.id} />
                <button
                  type="submit"
                  className="rounded-lg border px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50"
                >
                  Archiver
                </button>
              </form>
            )}
          </>
        }
      />

      <Card>
        <div className="flex gap-1 border-b p-2">
          {['Vue générale', 'Inscriptions', 'Financements', 'Paiements', 'Documents'].map(
            (t, i) => (
              <button
                key={t}
                className={`rounded-lg px-3 py-1.5 text-sm ${
                  i === 0 ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {t}
              </button>
            ),
          )}
        </div>
        <div className="grid grid-cols-3 gap-6 p-5 text-sm">
          <div>
            <h4 className="mb-2 font-semibold text-slate-900">Coordonnées</h4>
            <p className="text-slate-600">
              Nom : {student.lastName} {student.firstName}
              <br />
              Email : {student.email ?? '—'}
              <br />
              Tél : {student.phone ?? '—'}
              <br />
              Adresse : {[student.address, student.postalCode, student.city].filter(Boolean).join(', ') || '—'}
            </p>
          </div>
          <div>
            <h4 className="mb-2 font-semibold text-slate-900">Entreprise</h4>
            <p className="text-slate-600">
              {student.company ? (
                canViewCompany ? (
                  <Link href={`/companies/${student.company.id}`} className="text-blue-600 hover:underline">
                    {student.company.name}
                  </Link>
                ) : (
                  student.company.name
                )
              ) : (
                '—'
              )}
              <br />
              SIRET : {student.company?.siret ?? '—'}
              <br />
              Poste : {student.jobTitle ?? '—'}
            </p>
          </div>
          <div>
            <h4 className="mb-2 font-semibold text-slate-900">Notes internes</h4>
            <p className="text-slate-400">{student.internalNotes ?? '(texte libre)'}</p>
          </div>
        </div>
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <Card className="p-5 text-sm">
          <h4 className="mb-2 font-semibold text-slate-900">Inscription</h4>
          {enrollment ? (
            <p className="text-slate-600">
              <span className="font-medium">Inscription</span> — {enrollment.training.name}
              {admin && (
                <>
                  {' · '}
                  <Badge tone={admin.tone}>{admin.label}</Badge>
                </>
              )}
            </p>
          ) : (
            <p className="text-slate-500">Aucune inscription.</p>
          )}
        </Card>
        <Card className="p-5 text-sm">
          <h4 className="mb-2 font-semibold text-slate-900">Paiements</h4>
          {payments.length === 0 ? (
            <p className="text-slate-500">Aucun paiement.</p>
          ) : (
            <ul className="space-y-1 text-slate-600">
              {payments.map((p) => (
                <li key={p.id}>
                  {(p.amountCents / 100).toLocaleString('fr-FR', {
                    style: 'currency',
                    currency: 'EUR',
                  })}
                  {' · '}
                  {fmtDate(p.paymentDate)}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
