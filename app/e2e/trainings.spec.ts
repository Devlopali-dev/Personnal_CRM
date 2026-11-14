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

test('admin creates, edits and archives a training', async ({ page }) => {
  await login(page);

  await page.getByRole('link', { name: 'Formations' }).click();
  await page.getByRole('button', { name: /Nouvelle formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/new$/);

  const name = `Éco-conception ${suffix}`;
  await page.getByLabel('Nom').fill(name);
  await page.getByLabel('Référence').fill(`ECO-${suffix.toUpperCase()}`);
  await page.getByLabel('Durée (heures)').fill('14');
  await page.getByLabel('Prix (€)').fill('1500');
  await page.getByRole('button', { name: /Créer la formation/i }).click();

  await expect(page).toHaveURL(/\/trainings\/[0-9a-f-]+\/edit$/);
  await expect(page.getByRole('heading', { name })).toBeVisible();

  await page.getByLabel('Durée (heures)').fill('21');
  await page.getByRole('button', { name: /Enregistrer/i }).click();
  await expect(page).toHaveURL(/\/trainings\/[0-9a-f-]+\/edit$/);

  await page.getByRole('button', { name: /Archiver/i }).click();
  await expect(page).toHaveURL(/\/trainings$/);
  await expect(page.getByRole('link', { name })).toHaveCount(0);
});
