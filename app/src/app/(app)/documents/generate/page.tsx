import { prisma } from '@/lib/db';
import { requirePermission } from '@/lib/auth';
import { generateDocument } from '@/app/actions/documents';
import { PageHeader, PrimaryButton } from '@/components/ui';

const fieldClasses =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none';
const labelClasses = 'mb-1 block text-sm font-medium text-slate-700';

export default async function GenerateDocumentPage({
  searchParams,
}: {
  searchParams: Promise<{ templateId?: string }>;
}) {
  await requirePermission('document.write');

  const { templateId } = await searchParams;

  const templates = await prisma.documentTemplate.findMany({
    where: { isArchived: false },
    orderBy: { name: 'asc' },
    take: 100,
  });
  const students = await prisma.student.findMany({
    where: { isArchived: false },
    orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    take: 200,
    select: { id: true, lastName: true, firstName: true },
  });

  const selected = templateId && templates.some((t) => t.id === templateId) ? templateId : undefined;

  return (
    <>
      <PageHeader title="Générer un document" />
      <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-6">
        <form action={generateDocument} className="space-y-4">
          <div>
            <label htmlFor="templateId" className={labelClasses}>
              Modèle
            </label>
            <select
              id="templateId"
              name="templateId"
              className={fieldClasses}
              defaultValue={selected ?? ''}
              required
            >
              <option value="" disabled>
                Choisir un modèle…
              </option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="studentId" className={labelClasses}>
              Étudiant (optionnel)
            </label>
            <select id="studentId" name="studentId" className={fieldClasses} defaultValue="">
              <option value="">— Aucun —</option>
              {students.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.lastName} {s.firstName}
                </option>
              ))}
            </select>
          </div>
          <div className="flex gap-2 pt-2">
            <PrimaryButton>Générer</PrimaryButton>
          </div>
        </form>
      </div>
    </>
  );
}
