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

test('admin creates, edits, toggles and deletes an integration', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);

  const name = `Boutique-${suffix}`;

  await page.getByRole('link', { name: 'Automatisations' }).click();
  await expect(page).toHaveURL(/\/automations$/);
  await page.getByRole('button', { name: /Nouvelle intégration/i }).click();
  await expect(page).toHaveURL(/\/automations\/new$/);

  await page.locator('#name').fill(name);
  await page.locator('#provider').fill('ThriveCart');
  await page
    .locator('#config')
    .fill(JSON.stringify({ apiKey: 'sk_test', webhookSecret: 'whsec' }, null, 2));
  await page.getByRole('button', { name: /Créer l.intégration/i }).click();

  await expect(page).toHaveURL(/\/automations\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name })).toBeVisible();
  await expect(page.getByText('ThriveCart')).toBeVisible();
  await expect(page.getByText('sk_test')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Désactiver/i }).click();
  await expect(page.getByText('○ Inactif')).toBeVisible();

  await page.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/automations\/[0-9a-f-]+\/edit$/);
  await page.locator('#name').fill(`${name} (prod)`);
  await page.getByRole('button', { name: /Enregistrer/i }).click();

  await expect(page).toHaveURL(/\/automations\/[0-9a-f-]+$/);
  await expect(page.getByRole('heading', { name: `${name} (prod)` })).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Supprimer/i }).click();
  await expect(page).toHaveURL(/\/automations$/);
  await expect(page.getByRole('link', { name: `${name} (prod)` })).toHaveCount(0);
});
