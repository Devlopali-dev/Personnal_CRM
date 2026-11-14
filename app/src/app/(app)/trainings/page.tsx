import { prisma } from '@/lib/db';
import { Badge, PageHeader, PrimaryButton, TableShell, TableHead } from '@/components/ui';

export default async function TrainingsPage() {
  const trainings = await prisma.training.findMany({
    orderBy: { name: 'asc' },
      include: { versions: { orderBy: { versionNumber: 'desc' }, take: 1 } },
  });

  return (
    <>
      <PageHeader title="Formations" actions={<PrimaryButton>+ Nouvelle formation</PrimaryButton>} />
      <TableShell>
        <TableHead cols={['Nom', 'Réf', 'Durée', 'Prix', 'Version', 'Statut']} />
        <tbody className="divide-y divide-slate-200">
          {trainings.map((t) => (
            <tr key={t.id} className="hover:bg-slate-50">
              <td className="p-3 font-medium text-slate-900">{t.name}</td>
              <td className="p-3 text-slate-600">{t.reference}</td>
              <td className="p-3 text-slate-600">{t.durationHours}h</td>
              <td className="p-3 text-slate-600">
                {(t.priceCents / 100).toLocaleString('fr-FR', {
                  style: 'currency',
                  currency: 'EUR',
                })}
              </td>
              <td className="p-3 text-slate-600">v{t.versions[0]?.versionNumber ?? 1}</td>
              <td className="p-3">
                {t.isArchived ? (
                  <Badge tone="slate">Archivée</Badge>
                ) : (
                  <Badge tone={t.isActive ? 'green' : 'amber'}>
                    {t.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                )}
              </td>
            </tr>
          ))}
          {trainings.length === 0 && (
            <tr>
              <td colSpan={6} className="p-6 text-center text-slate-500">
                Aucune formation.
              </td>
            </tr>
          )}
        </tbody>
      </TableShell>
    </>
  );
}
