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

// Rejoue le clic de submit jusqu'à ce que l'état "Envoi…" prouve que l'action
// serveur a démarré (le submit avant hydratation est ignoré en Next 16).
async function submitUntilPending(page: import('@playwright/test').Page) {
  await expect(async () => {
    await page.getByRole('button', { name: /Simuler l.envoi/ }).click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Envoi')),
      { polling: 50, timeout: 2000 },
    );
  }).toPass({ timeout: 15_000 });
}

test('admin simulates, retries and deletes a webhook delivery', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const eventType = `order.created-${suffix}`;
  const targetUrl = `https://hooks.example.com/${suffix}`;
  const payload = JSON.stringify({ amount: 99, currency: 'EUR' });

  await page.getByRole('link', { name: 'Tentatives de webhook' }).click();
  await expect(page).toHaveURL(/\/automations\/deliveries$/);
  await page.getByRole('button', { name: /Simuler un envoi/i }).click();
  await expect(page).toHaveURL(/\/automations\/deliveries\/new$/);

  await page.locator('#eventType').fill(eventType);
  await page.locator('#targetUrl').fill(targetUrl);
  await page.locator('#payload').fill(payload);
  await page.locator('#status').selectOption('FAILED');
  await page.locator('#lastError').fill('Connexion refusée (test)');
  await submitUntilPending(page);

  await expect(page).toHaveURL(/\/automations\/deliveries\/[0-9a-f-]+$/);
  const deliveryId = page.url().match(/\/automations\/deliveries\/([0-9a-f-]+)$/)![1];
  await expect(page.getByRole('heading', { name: new RegExp(eventType) })).toBeVisible();
  await expect(page.locator('dl').getByText('⚠ Échec')).toBeVisible();
  await expect(page.locator('dl').getByText('Connexion refusée (test)')).toBeVisible();
  await expect(page.locator('pre').getByText('"amount": 99')).toBeVisible();
  await expect(page.locator('pre').getByText('"currency": "EUR"')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: 'Réessayer', exact: true }).click();
  await expect(page.locator('dl').getByText('En attente')).toBeVisible();

  await page.goto('/automations/deliveries');
  await expect(page).toHaveURL(/\/automations\/deliveries$/);
  const row = page.locator('tbody tr', { hasText: targetUrl });
  await expect(row).toHaveCount(1);
  await expect(row.getByText('En attente')).toBeVisible();

  await row.getByRole('link', { name: targetUrl }).click();
  await expect(page).toHaveURL(new RegExp(`/automations/deliveries/${deliveryId}$`));

  await page.getByRole('button', { name: /Supprimer/i }).click();
  await expect(page).toHaveURL(/\/automations\/deliveries$/);
  await expect(page.getByRole('link', { name: targetUrl })).toHaveCount(0);

  await page.getByRole('link', { name: 'Administration' }).click();
  await page.getByRole('button', { name: /Journal d.audit/i }).click();
  await expect(page).toHaveURL(/\/admin\/audit$/);

  const auditRows = page.locator('tbody tr', { hasText: deliveryId });
  await expect(auditRows).toHaveCount(3);

  const createRow = auditRows.filter({ hasText: 'Création' });
  await expect(createRow).toHaveCount(1);
  await expect(createRow.getByText('Tentative de webhook')).toBeVisible();
  await expect(createRow.getByText(eventType)).toBeVisible();

  const updateRow = auditRows.filter({ hasText: 'Modification' });
  await expect(updateRow).toHaveCount(1);

  const deleteRow = auditRows.filter({ hasText: 'Suppression' });
  await expect(deleteRow).toHaveCount(1);
});
