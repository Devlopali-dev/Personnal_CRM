import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@exemple.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';
const suffix = Date.now().toString(36);

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');
}

test('admin creates, edits and deletes a quality improvement action', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);

  const title = `Action-Quali-${suffix}`;

  await page.getByRole('link', { name: 'Qualité' }).click();
  await expect(page).toHaveURL(/\/quality$/);
  await page.getByRole('button', { name: /Nouvelle action/i }).click();
  await expect(page).toHaveURL(/\/quality\/new$/);

  await page.locator('#title').fill(title);
  await page.locator('#category').selectOption('COMPLAINT');
  await page.locator('#status').selectOption('IN_PROGRESS');
  await page.locator('#dueDate').fill('2026-01-15');
  await page.locator('#evidenceNote').fill('Rapport de réclamation client');
  await page.getByRole('button', { name: /Créer l.action/i }).click();

  await expect(page).toHaveURL(/\/quality\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.locator('dl').getByText('🔄 En cours')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/quality\/[0-9a-f-]+\/edit$/);
  await page.locator('#status').selectOption('DONE');
  await page.getByRole('button', { name: /Enregistrer/i }).click();

  await expect(page).toHaveURL(/\/quality\/[0-9a-f-]+$/);
  await expect(page.locator('dl').getByText('✓ Terminé')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Supprimer/i }).click();
  await expect(page).toHaveURL(/\/quality$/);
  await expect(page.getByRole('link', { name: title })).toHaveCount(0);
});
