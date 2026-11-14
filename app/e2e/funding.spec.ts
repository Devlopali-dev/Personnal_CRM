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

test('admin creates, edits and cancels a funding application', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);

  const firstName = `Fun${suffix}`;
  const lastName = `Test-${suffix}`;
  const trainingName = `Formation ${suffix}`;
  const dossierRef = `D-${suffix.toUpperCase()}`;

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
  await page.locator('#reference').fill(`FUN-${suffix.toUpperCase()}`);
  await page.getByRole('button', { name: /Créer la formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/[0-9a-f-]+\/edit$/);

  await page.getByRole('link', { name: 'Inscriptions' }).click();
  await expect(page).toHaveURL(/\/enrollments$/);
  await page.getByRole('button', { name: /Nouvelle inscription/i }).click();
  await expect(page).toHaveURL(/\/enrollments\/new$/);
  await page.locator('#studentId').selectOption({ label: `${lastName} ${firstName}` });
  await page.locator('#trainingId').selectOption({ label: `${trainingName} (FUN-${suffix.toUpperCase()})` });
  await page.locator('#adminStatus').selectOption('VALIDATED');
  await page.getByRole('button', { name: /Créer l.inscription/i }).click();
  await expect(page).toHaveURL(/\/enrollments\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Financements' }).click();
  await expect(page).toHaveURL(/\/funding$/);
  await page.getByRole('button', { name: /Nouveau dossier/i }).click();
  await expect(page).toHaveURL(/\/funding\/new$/);

  await page.locator('#enrollmentId').selectOption({ label: `${lastName} ${firstName} — ${trainingName}` });
  await page.locator('#type').selectOption('OPCO');
  await page.locator('#dossierReference').fill(dossierRef);
  await page.locator('#amountRequested').fill('2400');
  await page.locator('#amountAccepted').fill('2400');
  await page.locator('#status').selectOption('ACCEPTED');
  await page.getByRole('button', { name: /Créer le dossier/i }).click();

  await expect(page).toHaveURL(/\/funding\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: dossierRef })).toBeVisible();
  await expect(page.getByText('2 400,00 €').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /Annuler le dossier/i })).toBeVisible();

  await page.getByRole('button', { name: /Annuler le dossier/i }).click();
  await expect(page).toHaveURL(/\/funding$/);
  await expect(page.getByRole('link', { name: dossierRef })).toHaveCount(0);
});
