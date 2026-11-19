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

test('admin creates a questionnaire with typed questions and archives it', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);

  const qName = `Questionnaire ${suffix}`;

  await page.getByRole('link', { name: '📝 Questionnaires', exact: true }).click();
  await expect(page).toHaveURL(/\/questionnaires$/);
  await page.getByRole('button', { name: /Nouveau questionnaire/i }).click();
  await expect(page).toHaveURL(/\/questionnaires\/new$/);

  await page.locator('#name').fill(qName);

  await page.locator('input[name="questionLabel"]').first().fill('Note globale');
  await page.locator('select[name="questionType"]').first().selectOption('RATING');
  await page.locator('input[name="questionRequired"]').first().check();

  await page.getByRole('button', { name: /Ajouter une question/i }).click();
  await page.locator('input[name="questionLabel"]').nth(1).fill('Recommanderiez-vous ?');
  await page.locator('select[name="questionType"]').nth(1).selectOption('SINGLE_CHOICE');
  await page.locator('textarea[name="questionOptions"]').first().fill('Oui\nNon');

  await page.getByRole('button', { name: /Créer le questionnaire/i }).click();
  await page.waitForURL(/\/questionnaires\/[0-9a-f-]+$/);
  await page.goto(page.url());

  await expect(page.getByRole('heading', { name: new RegExp(qName) })).toBeVisible();
  await expect(page.locator('li', { hasText: 'Note globale' })).toBeVisible();
  await expect(page.locator('li', { hasText: 'Recommanderiez-vous ?' })).toBeVisible();
  await expect(
    page.locator('li', { hasText: 'Recommanderiez-vous ?' }),
  ).toContainText('Choix unique');
  await expect(page.getByRole('button', { name: /Archiver/i })).toBeVisible();

  await page.getByRole('button', { name: /Archiver/i }).click();
  await expect(page).toHaveURL(/\/questionnaires$/);
  await expect(page.getByRole('link', { name: new RegExp(qName) })).toBeVisible();
  await expect(page.getByText('Archivé').first()).toBeVisible();
});
