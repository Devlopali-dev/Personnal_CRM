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

test('admin creates, edits and deletes a Mattermost reference', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);

  const firstName = `Comm${suffix}`;
  const lastName = `Test-${suffix}`;
  const refName = `#etudiant-${suffix}`;

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await page.getByRole('button', { name: /Nouvel étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/new$/);
  await page.locator('#firstName').fill(firstName);
  await page.locator('#lastName').fill(lastName);
  await page.getByRole('button', { name: /Créer l.étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Communications' }).click();
  await expect(page).toHaveURL(/\/communications$/);
  await page.getByRole('button', { name: /Nouvelle référence/i }).click();
  await expect(page).toHaveURL(/\/communications\/new$/);

  await page.locator('#name').fill(refName);
  await page.locator('#type').selectOption('STUDENT_CHANNEL');
  await page.locator('#url').fill(`https://mattermost.exemple.fr/${refName}`);
  await page.locator('#linkKind').selectOption('student');
  await page.locator('#studentId').selectOption({ label: `${lastName} ${firstName}` });
  await page.getByRole('button', { name: /Créer la référence/i }).click();

  await expect(page).toHaveURL(/\/communications\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: refName })).toBeVisible();
  await expect(page.getByText(`${lastName} ${firstName}`).first()).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/communications\/[0-9a-f-]+\/edit$/);
  await page.locator('#description').fill('Canal de suivi pédagogique');
  await page.getByRole('button', { name: /Enregistrer/i }).click();

  await expect(page).toHaveURL(/\/communications\/[0-9a-f-]+$/);
  await expect(page.getByText('Canal de suivi pédagogique')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Supprimer/i }).click();
  await expect(page).toHaveURL(/\/communications$/);
  await expect(page.getByRole('link', { name: refName })).toHaveCount(0);
});
