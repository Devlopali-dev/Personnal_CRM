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

test('admin manages a funding organization and sees it in funding applications', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const funderName = `Finauto-${suffix}`;
  const reference = `CONV-${suffix.toUpperCase()}`;

  await page.getByRole('link', { name: 'Financeurs' }).click();
  await expect(page).toHaveURL(/\/funders$/);
  await page.getByRole('button', { name: /Nouvel organisme/i }).click();
  await expect(page).toHaveURL(/\/funders\/new$/);

  await page.locator('#name').fill(funderName);
  await page.locator('#type').selectOption('OPCO');
  await page.locator('#reference').fill(reference);
  await page.getByRole('button', { name: /Créer l.organisme/i }).click();

  await expect(page).toHaveURL(/\/funders\/[0-9a-f-]+$/);
  const funderId = page.url().match(/\/funders\/([0-9a-f-]+)$/)![1];
  await expect(page.getByRole('heading', { name: funderName })).toBeVisible();
  await expect(page.getByText('OPCO').first()).toBeVisible();
  await expect(page.getByText(reference)).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/funders\/[0-9a-f-]+\/edit$/);
  await page.locator('#reference').fill(`${reference}-2`);
  await page.getByRole('button', { name: /Enregistrer/i }).click();
  await expect(page).toHaveURL(new RegExp(`/funders/${funderId}$`));
  await expect(page.getByText(`${reference}-2`)).toBeVisible();

  await page.goto('/funding/new');
  await expect(page).toHaveURL(/\/funding\/new$/);
  await page.locator('#organizationId').selectOption({ label: `${funderName} (OPCO)` });

  await page.goto(`/funders/${funderId}`);
  await expect(page).toHaveURL(new RegExp(`/funders/${funderId}$`));
  await page.getByRole('button', { name: /Archiver/i }).click();
  await expect(page).toHaveURL(/\/funders$/);
  await expect(page.getByRole('link', { name: funderName, exact: true }).first()).toBeVisible();
  await expect(page.getByText('Archivé').first()).toBeVisible();

  await page.goto('/funding/new');
  await expect(page).toHaveURL(/\/funding\/new$/);
  await expect(page.locator('#organizationId option', { hasText: funderName })).toHaveCount(0);

  await page.goto('/admin/audit');
  await expect(page).toHaveURL(/\/admin\/audit$/);
  await expect(page.getByRole('cell', { name: 'Organisme financeur' }).first()).toBeVisible();
});
