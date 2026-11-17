import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@exemple.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');
}

async function openPermissions(page: import('@playwright/test').Page) {
  await page.getByRole('link', { name: 'Administration' }).click();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole('button', { name: /Permissions/i }).click();
  await expect(page).toHaveURL(/\/admin\/permissions$/);
  await expect(page.getByRole('heading', { name: 'Permissions par rôle' })).toBeVisible();
}

test('admin cannot remove admin.write from the ADMIN role', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);
  await openPermissions(page);

  const adminForm = page.locator('form').filter({ has: page.locator('input[value="ADMIN"]') });
  const adminWrite = adminForm.locator('input[value="admin.write"]');
  await expect(adminWrite).toBeChecked();
  await adminWrite.uncheck();
  await adminForm.getByRole('button', { name: /Enregistrer le rôle Admin/i }).click();

  await expect(page.getByText(/Impossible de retirer la permission/i)).toBeVisible();
  await expect(adminWrite).toBeChecked();
});

test('admin edits STUDENT role permissions and sees it in the audit log', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);
  await openPermissions(page);

  const studentForm = page.locator('form').filter({ has: page.locator('input[value="STUDENT"]') });
  const docRead = studentForm.locator('input[value="document.read"]');

  await expect(docRead).toBeChecked();

  await docRead.uncheck();
  await studentForm.getByRole('button', { name: /Enregistrer le rôle Étudiant/i }).click();

  await expect(docRead).not.toBeChecked();

  await page.goto('/admin/audit');
  await expect(page).toHaveURL(/\/admin\/audit$/);
  const roleRow = page.locator('tbody tr').filter({ hasText: 'Rôle' }).first();
  await expect(roleRow).toBeVisible();
  await expect(roleRow.getByText(/STUDENT/).first()).toBeVisible();

  await page.goto('/admin/permissions');
  const restoredForm = page.locator('form').filter({ has: page.locator('input[value="STUDENT"]') });
  await restoredForm.locator('input[value="document.read"]').check();
  await restoredForm.getByRole('button', { name: /Enregistrer le rôle Étudiant/i }).click();
  await expect(restoredForm.locator('input[value="document.read"]')).toBeChecked();
});
