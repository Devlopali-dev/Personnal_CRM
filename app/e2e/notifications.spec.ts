import { test, expect } from '@playwright/test';

// Les deux tests créent une « Notification de test » dans la même base : ils
// partagent l'état (lignes DB), donc exécution séquentielle pour éviter toute
// collision sur les cartes dupliquées.
test.describe.configure({ mode: 'serial' });

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@exemple.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');
}

async function submitUntilPending(
  page: import('@playwright/test').Page,
  button: import('@playwright/test').Locator,
  pendingText: string,
) {
  await expect(async () => {
    await button.click();
    await page.waitForFunction(
      (text) => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes(text)),
      pendingText,
      { polling: 50, timeout: 2000 },
    );
  }).toPass({ timeout: 15_000 });
}

async function deleteTestCards(
  page: import('@playwright/test').Page,
  cards: import('@playwright/test').Locator,
) {
  for (let i = 0; i < 100; i += 1) {
    const before = await cards.count();
    if (before === 0) break;
    await expect(async () => {
      await cards.first().getByRole('button', { name: /Supprimer/i }).click();
      await expect(cards).toHaveCount(before - 1);
    }).toPass({ timeout: 15_000 });
  }
}

test('admin creates test notifications, marks them read and deletes them', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  await page.getByRole('link', { name: '🔔 Notifications', exact: true }).click();
  await expect(page).toHaveURL(/\/notifications$/);
  await expect(page.getByRole('heading', { name: 'Notifications' })).toBeVisible();

  const cards = page.locator('div.rounded-xl').filter({ hasText: 'Notification de test' });

  await deleteTestCards(page, cards);

  await submitUntilPending(
    page,
    page.getByRole('button', { name: /Envoyer une notification de test/i }),
    'Envoi',
  );
  await expect(cards).toHaveCount(1);
  await expect(cards.first().getByText('Notification de test')).toBeVisible();
  await expect(cards.first().getByText('Test', { exact: true })).toBeVisible();
  await expect(cards.first().locator('span.bg-blue-500')).toHaveCount(1);

  await submitUntilPending(
    page,
    page.getByRole('button', { name: /Envoyer une notification de test/i }),
    'Envoi',
  );
  await expect(cards).toHaveCount(2);

  await page.getByRole('button', { name: /Tout marquer comme lu/i }).click();
  await expect(page.getByRole('button', { name: /Tout marquer comme lu/i })).toHaveCount(0);
  await expect(cards.locator('span.bg-blue-500')).toHaveCount(0);

  await submitUntilPending(
    page,
    page.getByRole('button', { name: /Envoyer une notification de test/i }),
    'Envoi',
  );
  await expect(cards).toHaveCount(3);
  await expect(cards.locator('span.bg-blue-500')).toHaveCount(1);

  await submitUntilPending(
    page,
    cards.first().getByRole('button', { name: /Marquer comme lu/i }),
    'Marquage',
  );
  await expect(cards.locator('span.bg-blue-500')).toHaveCount(0);

  for (let i = 0; i < 3; i += 1) {
    const before = await cards.count();
    await expect(async () => {
      await cards.first().getByRole('button', { name: /Supprimer/i }).click();
      await expect(cards).toHaveCount(before - 1);
    }).toPass({ timeout: 15_000 });
  }
  await expect(page.getByText('Aucune notification.')).toBeVisible();
});

test('admin sees notification creation and deletion in the audit log', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  await page.getByRole('link', { name: '🔔 Notifications', exact: true }).click();
  await expect(page).toHaveURL(/\/notifications$/);

  await submitUntilPending(
    page,
    page.getByRole('button', { name: /Envoyer une notification de test/i }),
    'Envoi',
  );

  const card = page.locator('div.rounded-xl').filter({ hasText: 'Notification de test' }).first();
  await expect(card.getByText('Notification de test')).toBeVisible();

  const notificationId = (await card.getAttribute('data-id')) ?? '';

  await page.goto('/admin/audit');
  await expect(page).toHaveURL(/\/admin\/audit$/);

  const auditRows = page.locator('tbody tr', { hasText: notificationId });
  await expect(auditRows).toHaveCount(1);
  await expect(auditRows.getByText('Création')).toBeVisible();
  await expect(auditRows.locator('td').nth(3).getByText('Notification', { exact: true })).toBeVisible();

  await page.goto('/notifications');
  const createdCard = page.locator(`div.rounded-xl[data-id="${notificationId}"]`);
  await expect(createdCard).toBeVisible();
  await deleteTestCards(page, createdCard);
});
