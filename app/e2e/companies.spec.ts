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

test('admin manages a company and links a student to it', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const companyName = `Entreprise-${suffix}`;
  const siret = `123${suffix.slice(0, 10)}`.padEnd(14, '7');
  const firstName = `Comp-${suffix}`;
  const lastName = 'Test';
  const email = `comp.${suffix}@example.com`;

  await page.getByRole('link', { name: 'Entreprises' }).click();
  await expect(page).toHaveURL(/\/companies$/);
  await page.getByRole('button', { name: /Nouvelle entreprise/i }).click();
  await expect(page).toHaveURL(/\/companies\/new$/);

  await page.locator('#name').fill(companyName);
  await page.locator('#siret').fill(siret);
  await page.locator('#city').fill('Lyon');
  await page.locator('#contactEmail').fill(`contact.${suffix}@example.com`);
  await page.getByRole('button', { name: /Créer l.entreprise/i }).click();

  await expect(page).toHaveURL(/\/companies\/[0-9a-f-]+$/);
  const companyId = page.url().match(/\/companies\/([0-9a-f-]+)$/)![1];
  await expect(page.getByRole('heading', { name: companyName })).toBeVisible();
  await expect(page.getByText(siret)).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/companies\/[0-9a-f-]+\/edit$/);
  await page.locator('#address').fill('12 rue de la Soie');
  await page.getByRole('button', { name: /Enregistrer/i }).click();

  await expect(page).toHaveURL(new RegExp(`/companies/${companyId}$`));
  await expect(page.getByText('12 rue de la Soie')).toBeVisible();

  await page.goto('/students/new');
  await expect(page).toHaveURL(/\/students\/new$/);
  await page.getByLabel('Prénom').fill(firstName);
  await page.getByLabel('Nom', { exact: true }).fill(lastName);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Entreprise').selectOption({ label: companyName });
  await page.getByRole('button', { name: /Créer l.étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/([0-9a-f-]+)$/);

  await expect(page.getByRole('link', { name: companyName })).toBeVisible();

  await page.getByRole('link', { name: 'Entreprises' }).click();
  await expect(page).toHaveURL(/\/companies$/);
  await page.getByRole('link', { name: companyName }).first().click();
  await expect(page).toHaveURL(new RegExp(`/companies/${companyId}$`));
  await expect(page.getByRole('cell', { name: new RegExp(`${lastName} ${firstName}`) })).toBeVisible();

  await page.getByRole('link', { name: 'Administration' }).click();
  await page.getByRole('link', { name: /Journal d.audit/i }).click();
  await expect(page).toHaveURL(/\/admin\/audit$/);
  await expect(page.getByRole('cell', { name: /Entreprise/ }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Entreprises' }).click();
  await expect(page).toHaveURL(/\/companies$/);
  await page.getByRole('link', { name: companyName }).first().click();
  await expect(page).toHaveURL(new RegExp(`/companies/${companyId}$`));

  await page.getByRole('button', { name: /Archiver/i }).click();
  await expect(page).toHaveURL(/\/companies$/);
  await expect(page.getByRole('link', { name: companyName }).first()).toBeVisible();
  await expect(page.getByText('Archivé').first()).toBeVisible();
});
