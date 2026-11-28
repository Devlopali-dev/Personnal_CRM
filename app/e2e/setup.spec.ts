import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

// Exécuté contre une base VIERGE (aucun admin) créée par setup.global-setup.ts.
// workers=1 + describe.serial : l'admin créé en test 4 sert au test 5.
const ADMIN_EMAIL = `admin.${Date.now().toString(36)}@example.com`;
const ADMIN_PASSWORD = 'Sup3rSecret!';

let db: PrismaClient | null = null;
function getDb(): PrismaClient {
  if (!db) {
    const connectionString =
      process.env.DATABASE_URL ?? 'postgresql://eco:eco@localhost:5432/eco_formation_setup';
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }
  return db;
}

test.describe.serial('Wizard de première connexion (/setup)', () => {
  test.beforeAll(async () => {
    await getDb().authIdentity.deleteMany({});
    await getDb().user.deleteMany({});
  });

  test.afterAll(async () => {
    if (db) {
      await db.$disconnect();
      db = null;
    }
  });

  test('sans admin, / et /login redirigent vers /setup', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/setup$/);

    await page.goto('/login');
    await expect(page).toHaveURL(/\/setup$/);
  });

  test('Authentik est inaccessible tant qu aucun admin n existe', async ({ page }) => {
    const loginRes = await page.request.get('/api/auth/authentik/login', { maxRedirects: 0 });
    expect(loginRes.status()).toBe(307);
    const loginLocation = loginRes.headers()['location'] ?? '';
    expect(new URL(loginLocation, 'http://localhost:3100').pathname).toBe('/setup');

    const callbackRes = await page.request.get('/api/auth/authentik/callback?code=x&state=y', {
      maxRedirects: 0,
    });
    expect(callbackRes.status()).toBe(307);
    const callbackLocation = callbackRes.headers()['location'] ?? '';
    expect(new URL(callbackLocation, 'http://localhost:3100').pathname).toBe('/setup');
  });

  test('le formulaire rejette une confirmation de mot de passe différente', async ({ page }) => {
    await page.goto('/setup');
    await expect(page.getByRole('heading', { name: /Bienvenue/i })).toBeVisible();

    await page.getByLabel('Nom complet').fill('Admin Setup');
    await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
    await page.getByLabel('Mot de passe', { exact: true }).fill('Passw0rd-A!');
    await page.getByLabel('Confirmer le mot de passe').fill('Different-1!');
    await page.getByRole('button', { name: 'Créer le compte administrateur' }).click();

    await expect(page.getByText('Les mots de passe ne correspondent pas.')).toBeVisible();
    await expect(page).toHaveURL(/\/setup$/);
  });

  test('la création du premier admin ouvre le dashboard', async ({ page }) => {
    await page.goto('/setup');
    await page.getByLabel('Nom complet').fill('Admin Setup');
    await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
    await page.getByLabel('Mot de passe', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByLabel('Confirmer le mot de passe').fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Créer le compte administrateur' }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

    const created = await getDb().user.findUnique({ where: { email: ADMIN_EMAIL } });
    expect(created).not.toBeNull();
    expect(created?.role).toBe('ADMIN');
  });

  test('après création, /setup redirige vers /login et le login fonctionne', async ({ page }) => {
    await page.goto('/setup');
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
    await page.getByLabel('Mot de passe', { exact: true }).fill(ADMIN_PASSWORD);
    await page.getByRole('button', { name: 'Se connecter' }).click();

    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
  });
});
