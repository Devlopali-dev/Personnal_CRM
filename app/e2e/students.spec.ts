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

test('admin creates, edits and archives a student', async ({ page }) => {
  await login(page);

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await page.getByRole('button', { name: /Nouvel étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/new$/);

  await page.getByLabel('Prénom').fill(`Jean-${suffix}`);
  await page.getByLabel('Nom', { exact: true }).fill('Dupont');
  await page.getByLabel('Email').fill(`jean.${suffix}@example.com`);
  await page.getByLabel('Ville').fill('Lyon');
  await page.getByRole('button', { name: /Créer l’étudiant/i }).click();

  await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: /DUPONT/ })).toBeVisible();

  await page.getByRole('link', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/edit$/);
  await page.getByLabel('Ville').fill('Paris');
  await page.getByRole('button', { name: /Enregistrer/i }).click();
  await expect(page.getByRole('heading', { name: /DUPONT/ })).toBeVisible();

  await page.getByRole('button', { name: /Archiver/i }).click();
  await expect(page).toHaveURL(/\/students$/);
  await expect(page.getByText(`Dupont, Jean-${suffix}`)).toHaveCount(0);
});
