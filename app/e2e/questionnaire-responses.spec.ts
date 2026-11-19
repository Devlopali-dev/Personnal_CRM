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

test('admin sends a questionnaire and a student answers it anonymously', async ({ page, context }) => {
  test.setTimeout(120000);
  await login(page);

  const email = `robin.${suffix}@example.com`;
  const qName = `Questionnaire ${suffix}`;

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await page.getByRole('button', { name: /Nouvel étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/new$/);
  await page.getByLabel('Prénom').fill(`Robin-${suffix}`);
  await page.getByLabel('Nom', { exact: true }).fill('Dupont');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: /Créer l’étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/([0-9a-f-]+)$/);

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
  const questionnaireId = page.url().match(/\/questionnaires\/([0-9a-f-]+)$/)![1];

  await page.goto(page.url());
  await expect(page.getByRole('heading', { name: new RegExp(qName) })).toBeVisible();

  await page.getByRole('checkbox', { name: `Dupont, Robin-${suffix}`, exact: true }).check();
  await page.getByRole('button', { name: /Envoyer le questionnaire/i }).click();
  await expect(page).toHaveURL(new RegExp(`/questionnaires/${questionnaireId}$`));

  const link = page.locator('a[href^="/repondre/"]').first();
  await expect(link).toBeVisible();
  const respondUrl = await link.getAttribute('href');

  const studentPage = await context.newPage();
  await studentPage.goto(respondUrl!);
  await expect(studentPage.getByRole('heading', { name: new RegExp(qName) })).toBeVisible();
  await expect(studentPage.getByText(/Répondant : Robin/)).toBeVisible();

  await studentPage.locator('input[name^="answer_"][value="4"]').first().check();
  await studentPage.locator('input[name^="answer_"][value="Oui"]').first().check();
  await studentPage.getByRole('button', { name: /Envoyer mes réponses/i }).click();
  await expect(studentPage.getByRole('heading', { name: 'Merci !' })).toBeVisible();

  await page.goto(`/questionnaires/${questionnaireId}`);
  const row = page.locator('tbody tr', { hasText: 'Dupont, Robin' });
  await expect(row).toBeVisible();
  await expect(row.getByText('Complété')).toBeVisible();

  await page.getByRole('link', { name: 'Administration' }).click();
  await page.getByRole('button', { name: /Journal d.audit/i }).click();
  await expect(page).toHaveURL(/\/admin\/audit$/);

  const sendRow = page.locator('tbody tr', { hasText: 'Envoi' }).filter({ hasText: questionnaireId });
  await expect(sendRow).toHaveCount(1);

  const completeRow = page.locator('tbody tr', { hasText: 'Complétion' }).filter({ hasText: 'Réponse questionnaire' });
  await expect(completeRow.first()).toBeVisible();
});
