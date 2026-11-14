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

test('admin creates an invoice, records a payment and cancels it', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);

  const firstName = `Bill${suffix}`;
  const lastName = `Test-${suffix}`;
  const invoiceNumber = `INV-${suffix.toUpperCase()}`;

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await page.getByRole('button', { name: /Nouvel étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/new$/);
  await page.locator('#firstName').fill(firstName);
  await page.locator('#lastName').fill(lastName);
  await page.getByRole('button', { name: /Créer l.étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/[0-9a-f-]+$/);

  await page.getByRole('link', { name: 'Facturation' }).click();
  await expect(page).toHaveURL(/\/billing$/);
  await page.getByRole('button', { name: /Nouvelle facture/i }).click();
  await expect(page).toHaveURL(/\/billing\/new$/);

  await page.locator('#number').fill(invoiceNumber);
  await page.locator('#studentId').selectOption({ label: `${lastName} ${firstName}` });
  const today = new Date().toISOString().slice(0, 10);
  await page.locator('#issueDate').fill(today);
  await page.locator('#dueDate').fill(today);
  await page.locator('input[name="lineDescription"]').fill('Formation Éco-conception');
  await page.locator('input[name="lineQuantity"]').fill('1');
  await page.locator('input[name="lineUnitPrice"]').fill('100');
  await page.getByRole('button', { name: /Créer la facture/i }).click();

  await expect(page).toHaveURL(/\/billing\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: `Facture ${invoiceNumber}` })).toBeVisible();
  await expect(page.getByText('100,00 €').first()).toBeVisible();

  await page.locator('#payAmount').fill('100');
  await page.locator('#payDate').fill(today);
  await page.locator('#payMethod').selectOption('BANK_TRANSFER');
  await page.locator('#payReference').fill('VIR-E2E');
  await page.getByRole('button', { name: /Enregistrer le paiement/i }).click();

  await expect(page.getByRole('button', { name: /Annuler la facture/i })).toBeVisible();
  await expect(page.getByText('Reste : 0,00 €')).toBeVisible();
  await expect(page.getByText('Payé').first()).toBeVisible();

  await page.getByRole('button', { name: /Annuler la facture/i }).click();
  await expect(page).toHaveURL(/\/billing$/);
  await expect(page.getByRole('link', { name: invoiceNumber })).toHaveCount(0);
});
