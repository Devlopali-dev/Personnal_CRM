import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { startOidcStub, stopOidcStub, userinfo } from './oidc-stub';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@exemple.fr';
const AUTHENTIK_ENABLED = process.env.AUTHENTIK_ENABLED === 'true';

let db: PrismaClient | null = null;
function getDb(): PrismaClient {
  if (!db) {
    const connectionString =
      process.env.DATABASE_URL ?? 'postgresql://eco:eco@localhost:5432/eco_formation';
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }
  return db;
}

function uniqueEmail(prefix: string): string {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}.${suffix}@example.com`;
}

test.describe('Authentik (OIDC mocké)', () => {
  // Le stub OIDC écoute sur un port fixe (3456) et partage userinfo mutable :
  // tous les tests doivent tourner dans le même worker (séquentiel), sinon
  // chaque worker tenterait d'écouter sur 3456 → EADDRINUSE.
  test.describe.configure({ mode: 'serial', timeout: 180_000 });

  test.skip(!AUTHENTIK_ENABLED, 'AUTHENTIK_ENABLED non activé dans cet environnement');

  test.beforeAll(async () => {
    await startOidcStub();
  });

  test.afterAll(async () => {
    await stopOidcStub();
    if (db) {
      await db.$disconnect();
      db = null;
    }
  });

  test('un admin existant se connecte par email via Authentik', async ({ page }) => {
    userinfo.sub = 'sub-oidc-admin';
    userinfo.email = ADMIN_EMAIL;
    userinfo.name = 'Administrateur';

    await page.goto('/login');
    await page.getByRole('link', { name: 'Se connecter avec Authentik' }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

    const identity = await getDb().authIdentity.findFirst({
      where: { provider: 'authentik', email: ADMIN_EMAIL },
    });
    expect(identity).not.toBeNull();
    expect(identity?.isVerified).toBe(true);
  });

  test('un email inconnu est provisionné automatiquement en ASSISTANT', async ({ page }) => {
    const email = uniqueEmail('oidc.assistant');
    userinfo.sub = `sub-${email}`;
    userinfo.email = email;
    userinfo.name = 'OIDC Assistant';

    await page.goto('/login');
    await page.getByRole('link', { name: 'Se connecter avec Authentik' }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

    const created = await getDb().user.findUnique({ where: { email } });
    expect(created).not.toBeNull();
    expect(created?.role).toBe('ASSISTANT');

    const identity = await getDb().authIdentity.findFirst({
      where: { provider: 'authentik', email },
    });
    expect(identity).not.toBeNull();

    await getDb().authIdentity.deleteMany({ where: { email } });
    await getDb().user.deleteMany({ where: { email } });
  });

  test('une connexion répétée ne crée pas de doublon (liaison par email)', async ({ page }) => {
    const email = uniqueEmail('oidc.liaison');
    userinfo.sub = `sub-${email}`;
    userinfo.email = email;

    await page.goto('/login');
    await page.getByRole('link', { name: 'Se connecter avec Authentik' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

    await page.goto('/login');
    await page.getByRole('link', { name: 'Se connecter avec Authentik' }).click();
    await expect(page).toHaveURL('/');

    const count = await getDb().user.count({ where: { email } });
    expect(count).toBe(1);

    await getDb().authIdentity.deleteMany({ where: { email } });
    await getDb().user.deleteMany({ where: { email } });
  });
});
