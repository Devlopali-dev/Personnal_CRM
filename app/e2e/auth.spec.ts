import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@exemple.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';

test('unauthenticated users are redirected to /login', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/login$/);
});

test('login page shows error on bad credentials', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill('wrong-password');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('Identifiants invalides.')).toBeVisible();
});

test('admin can log in and see the dashboard', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
});

test('sidebar shows the sections and navigates', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');

  const sections = [
    '📊 Tableau de bord', '👥 Étudiants', '📚 Formations', '🗓️ Sessions', '✍️ Inscriptions',
    '🏦 Financements', '🧾 Facturation', '📝 Questionnaires', '📄 Documents',
    '💬 Communications', '⚙️ Automatisations', '🛡️ Qualité', '🔧 Administration',
  ];
  for (const label of sections) {
    await expect(page.getByRole('link', { name: label, exact: true })).toBeVisible();
  }

  await expect(page.getByRole('link', { name: '🎯 Questionnaires formation', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '🕸️ Tentatives de webhook', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '🗂️ File de tâches', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: '🔔 Notifications', exact: true })).toBeVisible();

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await expect(page).toHaveURL(/\/students$/);
  await expect(page.getByRole('heading', { name: 'Étudiants' })).toBeVisible();
});

test('logout returns to /login', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');

  await expect(async () => {
    if (!page.url().endsWith('/login')) {
      await page.getByRole('button', { name: /Déconnexion/i }).click();
    }
    await expect(page).toHaveURL(/\/login$/);
  }).toPass({ timeout: 15_000 });
});
