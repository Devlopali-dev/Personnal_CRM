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

async function createStudent(
  page: import('@playwright/test').Page,
  firstName: string,
  lastName: string,
  email: string,
) {
  await page.goto('/students/new');
  await expect(page).toHaveURL(/\/students\/new$/);
  await page.getByLabel('Prénom').fill(firstName);
  await page.getByLabel('Nom', { exact: true }).fill(lastName);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Ville').fill('Lyon');
  await page.getByRole('button', { name: /Créer l.étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/);
}

test('admin uses the global search to find a student', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const firstName = `Search-${suffix}`;
  await createStudent(page, firstName, 'Recherche', `search.${suffix}@example.com`);

  await page.getByPlaceholder('Recherche globale...').fill(firstName);
  await page.keyboard.press('Enter');

  await expect(page).toHaveURL(/\/search\?q=/);
  await expect(page.getByRole('heading', { name: 'Résultats de recherche' })).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(`Recherche, ${firstName}`) })).toBeVisible();
});

test('admin opens the session calendar and navigates months', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  await page.getByRole('link', { name: 'Sessions' }).click();
  await expect(page).toHaveURL(/\/sessions$/);
  await page.getByRole('button', { name: /Calendrier/i }).click();
  await expect(page).toHaveURL(/\/sessions\/calendar$/);
  await expect(page.getByRole('heading', { name: 'Calendrier des sessions' })).toBeVisible();

  await page.getByRole('button', { name: /Mois suivant/i }).click();
  await expect(page).toHaveURL(/month=\d{4}-\d{2}/);
  const nextMatch = page.url().match(/month=(\d{4})-(\d{2})/);
  expect(nextMatch).not.toBeNull();
  const [ny, nm] = [Number(nextMatch![1]), Number(nextMatch![2])];
  const prev = ny - (nm === 1 ? 1 : 0);
  const prevMonth = `${prev}-${nm === 1 ? 12 : nm - 1}`;

  await page.getByRole('button', { name: /Mois précédent/i }).click();
  await expect(page).toHaveURL(new RegExp(`month=${prevMonth}`));
});

test('admin exports students CSV from the students page', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await expect(page).toHaveURL(/\/students$/);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exporter CSV/i }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^etudiants-/);
});

test('admin detects and merges duplicate students', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const firstName = `Dup-${suffix}`;
  const email = `dup.${suffix}@example.com`;

  await createStudent(page, `${firstName}-A`, 'Merge', email);
  const keepId = page.url().match(/\/students\/([0-9a-f-]+)$/)![1];

  await createStudent(page, `${firstName}-B`, 'Merge', email);
  const mergeId = page.url().match(/\/students\/([0-9a-f-]+)$/)![1];

  await page.goto('/students/duplicates');
  await expect(page).toHaveURL(/\/students\/duplicates$/);
  await expect(page.getByRole('heading', { name: 'Doublons détectés' })).toBeVisible();

  await expect(
    page.getByText(new RegExp(`Même adresse email`)).first(),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: new RegExp(`Merge, ${firstName}-A`) })).toBeVisible();

  await page.getByRole('button', { name: /Fusionner dans/i }).click();
  await expect(page).toHaveURL(new RegExp(`/students/${keepId}$`));

  await expect(page.getByText(`${firstName}-A`).first()).toBeVisible();

  await page.goto('/students');
  await expect(page).toHaveURL(/\/students$/);
  await expect(page.getByRole('link', { name: new RegExp(`Merge, ${firstName}-B`) })).toHaveCount(0);
  await expect(page.getByRole('link', { name: new RegExp(`Merge, ${firstName}-A`) })).toBeVisible();
  expect(keepId).not.toBe(mergeId);
});
