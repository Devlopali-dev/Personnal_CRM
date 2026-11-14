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

test('admin creates a document template, generates a document and archives the template', async ({
  page,
}) => {
  test.setTimeout(90000);
  await login(page);

  const templateName = `Convention ${suffix}`;

  await page.getByRole('link', { name: 'Documents' }).click();
  await expect(page).toHaveURL(/\/documents$/);
  await page.getByRole('button', { name: /Modèles/i }).click();
  await expect(page).toHaveURL(/\/documents\/templates$/);

  await page.getByRole('button', { name: /Nouveau modèle/i }).click();
  await expect(page).toHaveURL(/\/documents\/templates\/new$/);

  await page.locator('#name').fill(templateName);
  await page.locator('#type').selectOption('CONVENTION');
  await page.locator('#body').fill('Convention entre {{organisme}} et {{nom}} {{prenom}}');
  await page.locator('#variables').fill('organisme\nnom\nprenom');
  await page.getByRole('button', { name: /Créer le modèle/i }).click();

  await expect(page).toHaveURL(/\/documents\/templates\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: templateName })).toBeVisible();
  await expect(page.getByText('{{organisme}}', { exact: true })).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Générer/i }).click();
  await expect(page).toHaveURL(/\/documents\/generate\?templateId=/);
  await page.getByRole('button', { name: /^Générer$/ }).click();

  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);
  await expect(page.getByText('Généré').first()).toBeVisible();

  await page.goto('/documents/templates');
  await expect(page.getByRole('link', { name: templateName })).toBeVisible();

  await page.getByRole('link', { name: templateName }).click();
  await expect(page).toHaveURL(/\/documents\/templates\/[0-9a-f-]+$/);
  await page.getByRole('button', { name: /Archiver/i }).click();
  await expect(page).toHaveURL(/\/documents\/templates$/);
  await expect(page.getByText('Archivé').first()).toBeVisible();
});
