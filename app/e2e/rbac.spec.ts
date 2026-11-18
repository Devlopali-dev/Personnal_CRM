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

// Le submit d'un formulaire useActionState émis avant la fin de l'hydratation
// React part en POST de navigation sans déclencher l'action (le champ caché
// $ACTION_REF est vide tant que l'hydratation n'a pas eu lieu). On rejoue le
// clic jusqu'à ce que l'état "Enregistrement…" prouve que l'action a démarré.
async function submitForm(page: import('@playwright/test').Page, form: import('@playwright/test').Locator) {
  const submit = form.getByRole('button', { name: /Enregistrer le rôle/i });
  await expect(async () => {
    await submit.click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Enregistrement')),
      { polling: 50, timeout: 2000 },
    );
  }).toPass({ timeout: 15_000 });
  await expect(form.getByRole('button', { name: /Enregistrer le rôle/i })).toBeVisible();
}

test('admin cannot remove admin.write from the ADMIN role', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);
  await openPermissions(page);

  const adminForm = page.locator('form').filter({ has: page.locator('input[value="ADMIN"]') });
  const adminWrite = adminForm.locator('input[value="admin.write"]');
  await expect(adminWrite).toBeChecked();
  await adminWrite.uncheck();
  await submitForm(page, adminForm);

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
  await submitForm(page, studentForm);

  await expect(docRead).not.toBeChecked();

  await page.goto('/admin/audit');
  await expect(page).toHaveURL(/\/admin\/audit$/);
  const roleRow = page.locator('tbody tr').filter({ hasText: 'Rôle' }).first();
  await expect(roleRow).toBeVisible();
  await expect(roleRow.getByText(/STUDENT/).first()).toBeVisible();

  await page.goto('/admin/permissions');
  const restoredForm = page.locator('form').filter({ has: page.locator('input[value="STUDENT"]') });
  await restoredForm.locator('input[value="document.read"]').check();
  await submitForm(page, restoredForm);
  await expect(restoredForm.locator('input[value="document.read"]')).toBeChecked();
});
