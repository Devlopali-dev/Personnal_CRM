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

test('admin manages a waitlist entry and transitions its status', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const firstName = `Wait-${suffix}`;
  const lastName = 'Test';
  const email = `wait.${suffix}@example.com`;
  const trainingName = `SessForm ${suffix}`;
  const sessionName = `Session ${suffix}`;

  await page.goto('/students/new');
  await expect(page).toHaveURL(/\/students\/new$/);
  await page.getByLabel('Prénom').fill(firstName);
  await page.getByLabel('Nom', { exact: true }).fill(lastName);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: /Créer l.étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Formations' }).click();
  await expect(page).toHaveURL(/\/trainings$/);
  await page.getByRole('button', { name: /Nouvelle formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/new$/);
  await page.locator('#name').fill(trainingName);
  await page.locator('#reference').fill(`WAIT-${suffix.toUpperCase()}`);
  await page.getByRole('button', { name: /Créer la formation/i }).click();
  await expect(page).toHaveURL(/\/trainings\/[0-9a-f-]+\/edit$/);

  await page.goto('/sessions');
  await expect(page).toHaveURL(/\/sessions$/);
  await page.getByRole('button', { name: /Nouvelle session/i }).click();
  await expect(page).toHaveURL(/\/sessions\/new$/);
  await page.locator('#trainingId').selectOption({ label: `${trainingName} (WAIT-${suffix.toUpperCase()})` });
  await page.locator('#name').fill(sessionName);
  await page.locator('#startDate').fill('2026-04-06T09:00');
  await page.locator('#endDate').fill('2026-04-10T17:00');
  await page.locator('#capacity').fill('10');
  await page.locator('#status').selectOption('OPEN');
  await page.getByRole('button', { name: /Créer la session/i }).click();
  await expect(page).toHaveURL(/\/sessions\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Listes d’attente' }).click();
  await expect(page).toHaveURL(/\/waitlists$/);
  await page.getByRole('button', { name: /Ajouter un étudiant/i }).click();
  await expect(page).toHaveURL(/\/waitlists\/new$/);

  await page.locator('#sessionId').selectOption({ label: sessionName });
  await page.locator('#studentId').selectOption({ label: `${lastName} ${firstName}` });
  await page.getByRole('button', { name: /Ajouter à la liste/i }).click();

  await expect(page).toHaveURL(/\/waitlists\/[0-9a-f-]+$/);
  const entryId = page.url().match(/\/waitlists\/([0-9a-f-]+)$/)![1];
  await page.goto(page.url());
  await expect(page.getByRole('heading', { name: `${lastName} ${firstName}` })).toBeVisible();
  await expect(page.locator('span.text-3xl', { hasText: '1' })).toBeVisible();
  await expect(page.getByText('En attente', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Proposer une place/i }).click();
  await expect(page.getByText('Proposée', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: /Accepter la place/i }).click();
  await expect(page.getByText('Acceptée', { exact: true })).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/waitlists\/[0-9a-f-]+\/edit$/);
  await page.locator('#position').fill('2');
  await page.getByRole('button', { name: /Enregistrer/i }).click();
  await expect(page).toHaveURL(new RegExp(`/waitlists/${entryId}$`));
  await expect(page.locator('span.text-3xl', { hasText: '2' })).toBeVisible();

  await page.getByRole('button', { name: /Retirer de la liste/i }).click();
  await expect(page).toHaveURL(/\/waitlists$/);
  await expect(page.getByRole('cell', { name: `${lastName} ${firstName}` })).toHaveCount(0);

  await page.goto('/admin/audit');
  await expect(page).toHaveURL(/\/admin\/audit$/);
  await expect(page.getByRole('cell', { name: 'Liste d’attente' }).first()).toBeVisible();
});
