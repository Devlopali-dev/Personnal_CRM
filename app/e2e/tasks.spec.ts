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

async function submitUntilPending(page: import('@playwright/test').Page) {
  await expect(async () => {
    await page.getByRole('button', { name: /Cr.er la t.che/ }).click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Envoi')),
      { polling: 50, timeout: 2000 },
    );
  }).toPass({ timeout: 15_000 });
}

test('admin creates, relances and deletes a task', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const type = `export.invoices-${suffix}`;
  const payload = JSON.stringify({ year: 2026 });

  await page.getByRole('link', { name: 'File de tâches' }).click();
  await expect(page).toHaveURL(/\/automations\/tasks$/);
  await page.getByRole('button', { name: /Cr.er une t.che/i }).click();
  await expect(page).toHaveURL(/\/automations\/tasks\/new$/);

  await page.locator('#type').fill(type);
  await page.locator('#payload').fill(payload);
  await page.locator('#status').selectOption('FAILED');
  await page.locator('#lastError').fill('Traitement interrompu (test)');
  await submitUntilPending(page);

  await expect(page).toHaveURL(/\/automations\/tasks\/[0-9a-f-]+$/);
  const taskId = page.url().match(/\/automations\/tasks\/([0-9a-f-]+)$/)![1];
  await expect(page.getByRole('heading', { name: new RegExp(type) })).toBeVisible();
  await expect(page.locator('dl').getByText('⚠ Échec')).toBeVisible();
  await expect(page.locator('dl').getByText('Traitement interrompu (test)')).toBeVisible();
  await expect(page.locator('pre').getByText('"year": 2026')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: 'Relancer', exact: true }).click();
  await expect(page.locator('dl').getByText('En attente')).toBeVisible();

  await page.goto('/automations/tasks');
  await expect(page).toHaveURL(/\/automations\/tasks$/);
  const row = page.locator('tbody tr', { hasText: type });
  await expect(row).toHaveCount(1);
  await expect(row.getByText('En attente')).toBeVisible();

  await row.getByRole('link', { name: type }).click();
  await expect(page).toHaveURL(new RegExp(`/automations/tasks/${taskId}$`));

  await page.getByRole('button', { name: /Supprimer/i }).click();
  await expect(page).toHaveURL(/\/automations\/tasks$/);
  await expect(page.getByRole('link', { name: type })).toHaveCount(0);

  await page.getByRole('link', { name: 'Administration' }).click();
  await page.getByRole('button', { name: /Journal d.audit/i }).click();
  await expect(page).toHaveURL(/\/admin\/audit$/);

  const auditRows = page.locator('tbody tr', { hasText: taskId });
  await expect(auditRows).toHaveCount(3);

  const createRow = auditRows.filter({ hasText: 'Création' });
  await expect(createRow).toHaveCount(1);
  await expect(createRow.getByText('Tâche technique')).toBeVisible();
  await expect(createRow.getByText(type)).toBeVisible();

  const updateRow = auditRows.filter({ hasText: 'Modification' });
  await expect(updateRow).toHaveCount(1);

  const deleteRow = auditRows.filter({ hasText: 'Suppression' });
  await expect(deleteRow).toHaveCount(1);
});
