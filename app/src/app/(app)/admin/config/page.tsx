import Link from 'next/link';
import { requirePermission } from '@/lib/auth';
import { snapshotForUI } from '@/lib/settings';
import { PageHeader } from '@/components/ui';
import { ConfigSettingsForm } from '@/components/config-form';

export default async function AdminConfigPage() {
  await requirePermission('admin.read');

  const snapshots = await snapshotForUI();

  const infra = [
    { label: 'APP_URL', value: process.env.APP_URL ?? '' },
    { label: 'ORG_TIMEZONE', value: process.env.ORG_TIMEZONE ?? '' },
    { label: 'STORAGE_DIR', value: process.env.STORAGE_DIR ?? '' },
    { label: 'SESSION_SECRET', value: process.env.SESSION_SECRET ?? '', sensitive: true },
    { label: 'AUTHENTIK_ENABLED', value: process.env.AUTHENTIK_ENABLED ?? '' },
    { label: 'AUTHENTIK_ISSUER', value: process.env.AUTHENTIK_ISSUER ?? '' },
    { label: 'AUTHENTIK_CLIENT_ID', value: process.env.AUTHENTIK_CLIENT_ID ?? '' },
  ];

  return (
    <>
      <PageHeader
        title="Configuration"
        subtitle="Clés API et secrets des intégrations, éditables ici ou via l'environnement."
        actions={
          <Link href="/admin">
            <span className="text-sm font-medium text-blue-600 hover:underline">
              ← Retour à l&apos;administration
            </span>
          </Link>
        }
      />
      <ConfigSettingsForm snapshots={snapshots} infra={infra} />
    </>
  );
}
