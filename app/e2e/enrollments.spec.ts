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

test('admin creates, edits and cancels an enrollment', async ({ page }) => {
  test.setTimeout(60000);
  await login(page);

  const firstName = `Enr${suffix}`;
  const lastName = `Test-${suffix}`;
  const trainingName = `Formation ${suffix}`;

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await page.getByRole('button', { name: /Nouvel étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/new$/);
  await page.locator('#firstName').fill(firstName);
  await page.locator('#lastName').fill(lastName);
  await page.getByRole('button', { name: /Créer l.étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Formations' }).click();
  await expect(page).toHaveURL(/\/trainings$/);
  await page.getByRole('button', { name: /Nouvelle formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/new$/);
  await page.locator('#name').fill(trainingName);
  await page.locator('#reference').fill(`ENR-${suffix.toUpperCase()}`);
  await page.getByRole('button', { name: /Créer la formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/[0-9a-f-]+\/edit$/);

  await page.getByRole('link', { name: 'Inscriptions' }).click();
  await expect(page).toHaveURL(/\/enrollments$/);
  await page.getByRole('button', { name: /Nouvelle inscription/i }).click();
  await expect(page).toHaveURL(/\/enrollments\/new$/);

  await page.locator('#studentId').selectOption({ label: `${lastName} ${firstName}` });
  await page.locator('#trainingId').selectOption({ label: `${trainingName} (ENR-${suffix.toUpperCase()})` });
  await page.locator('#adminStatus').selectOption('VALIDATED');
  await page.getByRole('button', { name: /Créer l.inscription/i }).click();

  await expect(page).toHaveURL(/\/enrollments\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: new RegExp(`Inscription — ${lastName} ${firstName}`) })).toBeVisible();

  await expect(page.getByRole('button', { name: /Annuler l.inscription/i })).toBeVisible();

  await page.getByRole('button', { name: /Annuler l.inscription/i }).click();
  await expect(page).toHaveURL(/\/enrollments$/);
  await expect(page.getByRole('link', { name: new RegExp(`${lastName} ${firstName.charAt(0)}\\.`) })).toHaveCount(0);
});
