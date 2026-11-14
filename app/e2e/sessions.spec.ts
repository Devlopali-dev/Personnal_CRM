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

test('admin creates, edits and cancels a session', async ({ page }) => {
  test.setTimeout(60000);
  await login(page);

  const trainingName = `SessForm ${suffix}`;
  const sessionName = `Session ${suffix}`;

  await page.getByRole('link', { name: 'Formations' }).click();
  await expect(page).toHaveURL(/\/trainings$/);
  await page.getByRole('button', { name: /Nouvelle formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/new$/);
  await page.locator('#name').fill(trainingName);
  await page.locator('#reference').fill(`SES-${suffix.toUpperCase()}`);
  await page.getByRole('button', { name: /Créer la formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/[0-9a-f-]+\/edit$/);

  await page.goto('/sessions');
  await expect(page).toHaveURL(/\/sessions$/);
  await page.getByRole('button', { name: /Nouvelle session/i }).click();
  await expect(page).toHaveURL(/\/sessions\/new$/);

  await page.locator('#trainingId').selectOption({ label: `${trainingName} (SES-${suffix.toUpperCase()})` });
  await page.locator('#name').fill(sessionName);
  await page.locator('#startDate').fill('2026-03-02T09:00');
  await page.locator('#endDate').fill('2026-03-06T17:00');
  await page.locator('#capacity').fill('15');
  await page.locator('#status').selectOption('OPEN');
  await page.getByRole('button', { name: /Créer la session/i }).click();

  await expect(page).toHaveURL(/\/sessions\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: sessionName })).toBeVisible();
  await expect(page.getByRole('button', { name: /Annuler la session/i })).toBeVisible();

  await page.getByRole('button', { name: /Annuler la session/i }).click();
  await expect(page).toHaveURL(/\/sessions$/);
  await expect(page.getByRole('link', { name: sessionName })).toHaveCount(0);
});
