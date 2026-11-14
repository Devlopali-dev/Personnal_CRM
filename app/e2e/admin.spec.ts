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

test('admin creates, edits, deactivates and reactivates a user', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);

  const name = `User-${suffix}`;
  const email = `user-${suffix}@exemple.fr`;

  await page.getByRole('link', { name: 'Administration' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole('button', { name: /Nouvel utilisateur/i }).click();
  await expect(page).toHaveURL(/\/admin\/new$/);

  const createForm = page.locator('form').filter({ has: page.locator('#role') });
  await createForm.locator('#name').fill(name);
  await createForm.locator('#role').selectOption('ASSISTANT');
  await createForm.locator('#email').fill(email);
  await createForm.locator('#password').fill('ChangeMe123!');
  await createForm.getByRole('button', { name: /Créer l.utilisateur/i }).click();

  await expect(page).toHaveURL(/\/admin\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.locator('dl').getByText('Assistant')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Désactiver/i }).click();
  await expect(page.locator('dl').getByText('Inactif')).toBeVisible();

  await page.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/admin\/[0-9a-f-]+\/edit$/);
  await page.locator('#role').selectOption('TRAINER');
  await page.getByRole('button', { name: /Enregistrer/i }).click();

  await expect(page).toHaveURL(/\/admin\/[0-9a-f-]+$/);
  await expect(page.locator('dl').getByText('Formateur')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Réactiver/i }).click();
  await expect(page.locator('dl').getByText('Actif')).toBeVisible();
});
