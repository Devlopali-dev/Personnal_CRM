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

// Rejoue le clic de submit jusqu'à ce que l'état "Enregistrement…" prouve que
// l'action serveur a démarré (le submit avant hydratation est ignoré).
async function submitUntilPending(page: import('@playwright/test').Page) {
  await expect(async () => {
    await page.getByRole('button', { name: /Associer le questionnaire|Enregistrer/ }).last().click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Enregistrement')),
      { polling: 50, timeout: 2000 },
    );
  }).toPass({ timeout: 15_000 });
}

test('admin links a questionnaire to a training and manages the association', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const trainingName = `SurvForm ${suffix}`;
  const qName = `SurvQ ${suffix}`;

  await page.getByRole('link', { name: 'Formations' }).click();
  await expect(page).toHaveURL(/\/trainings$/);
  await page.getByRole('button', { name: /Nouvelle formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/new$/);
  await page.locator('#name').fill(trainingName);
  await page.locator('#reference').fill(`SURV-${suffix.toUpperCase()}`);
  await page.getByRole('button', { name: /Créer la formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/[0-9a-f-]+\/edit$/);

  await page.goto('/questionnaires/new');
  await expect(page).toHaveURL(/\/questionnaires\/new$/);
  await page.locator('#name').fill(qName);
  await page.locator('input[name="questionLabel"]').first().fill('Note globale');
  await page.locator('select[name="questionType"]').first().selectOption('RATING');
  await page.getByRole('button', { name: /Créer le questionnaire/i }).click();
  await page.waitForURL(/\/questionnaires\/[0-9a-f-]+$/);

  await page.goto('/surveys');
  await expect(page).toHaveURL(/\/surveys$/);
  await page.getByRole('button', { name: /Nouvelle association/i }).click();
  await expect(page).toHaveURL(/\/surveys\/new$/);

  await page.locator('#trainingId').selectOption({ label: `${trainingName} (SURV-${suffix.toUpperCase()})` });
  await page.locator('#questionnaireId').selectOption({ label: qName });
  await page.locator('#trigger').selectOption({ label: 'Satisfaction à chaud' });
  await submitUntilPending(page);

  await expect(page).toHaveURL(/\/surveys$/);
  await page.goto(page.url());
  const row = page.locator('tbody tr', { hasText: trainingName });
  await expect(row).toBeVisible();
  await expect(row).toContainText(qName);
  await expect(row).toContainText('Satisfaction à chaud');

  await row.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/surveys\/[0-9a-f-]+\/edit$/);
  await page.locator('#trigger').selectOption({ label: 'Analyse des besoins' });
  await submitUntilPending(page);

  await expect(page).toHaveURL(/\/surveys$/);
  await page.goto(page.url());
  const editedRow = page.locator('tbody tr', { hasText: trainingName });
  await expect(editedRow).toBeVisible();
  await expect(editedRow).toContainText('Analyse des besoins');

  await expect(async () => {
    if (await page.locator('tbody tr', { hasText: trainingName }).count() === 1) {
      await page.locator('tbody tr', { hasText: trainingName }).getByRole('button', { name: /Supprimer/i }).click();
    }
    await expect(page.locator('tbody tr', { hasText: trainingName })).toHaveCount(0);
  }).toPass({ timeout: 15_000 });

  await page.getByRole('link', { name: 'Administration' }).click();
  await page.getByRole('button', { name: /Journal d.audit/i }).click();
  await expect(page).toHaveURL(/\/admin\/audit$/);
  await expect(page.getByRole('cell', { name: 'Questionnaire de formation' }).first()).toBeVisible();
});
