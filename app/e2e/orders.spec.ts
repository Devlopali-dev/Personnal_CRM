import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@exemple.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';

test('admin can reach the orders page from the sidebar', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');

  await page.getByRole('link', { name: 'Commandes' }).click();
  await expect(page).toHaveURL(/\/billing\/orders$/);
  await expect(page.getByRole('heading', { name: 'Commandes' })).toBeVisible();
});
