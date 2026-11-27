import { test, expect } from '@playwright/test';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@exemple.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';
const APP_URL = process.env.APP_URL ?? 'http://localhost:3000';
const WEBHOOK_SECRET = process.env.DOCUMENSO_WEBHOOK_SECRET ?? 'e2e-documenso-secret';
const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');
}

test('admin sends a document for signature and completes it via webhook', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const templateName = `Accord de stage ${suffix}`;
  const signerEmail = `signataire.${suffix}@example.com`;

  await page.getByRole('link', { name: 'Documents' }).click();
  await expect(page).toHaveURL(/\/documents$/);
  await page.getByRole('button', { name: /Modèles/i }).click();
  await expect(page).toHaveURL(/\/documents\/templates$/);

  await page.getByRole('button', { name: /Nouveau modèle/i }).click();
  await expect(page).toHaveURL(/\/documents\/templates\/new$/);

  await page.locator('#name').fill(templateName);
  await page.locator('#type').selectOption('CONVENTION');
  await page.locator('#body').fill(`Convention de formation ${suffix} pour {{nom}} {{prenom}}`);
  await page.locator('#variables').fill('nom\nprenom');
  await page.getByRole('button', { name: /Créer le modèle/i }).click();

  await expect(page).toHaveURL(/\/documents\/templates\/[0-9a-f-]+$/);
  await page.getByRole('button', { name: /Générer/i }).click();
  await expect(page).toHaveURL(/\/documents\/generate\?templateId=/);
  await page.getByRole('button', { name: /^Générer$/ }).click();

  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);
  await expect(page.getByText('Généré').first()).toBeVisible();
  await expect(page.getByText('Aucune signature demandée.')).toBeVisible();

  await page.getByLabel('Email du signataire').fill(signerEmail);
  await page.getByRole('button', { name: 'Envoyer pour signature' }).click();

  await expect(page).toHaveURL(/\/documents\/[0-9a-f-]+$/);
  await expect(page.getByText('À signer').first()).toBeVisible();
  await expect(page.getByText(signerEmail)).toBeVisible();
  await expect(page.getByText('Envoyé').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Envoyer pour signature' })).toHaveCount(0);

  const signatureId = await page
    .locator('li[data-id]')
    .first()
    .getAttribute('data-id');
  expect(signatureId).toBeTruthy();

  const response = await fetch(`${APP_URL}/api/webhooks/documenso`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-documenso-secret': WEBHOOK_SECRET,
    },
    body: JSON.stringify({
      event: 'DOCUMENT_COMPLETED',
      payload: {
        id: 1,
        externalId: signatureId,
        status: 'COMPLETED',
        title: 'convention.pdf',
        completedAt: new Date().toISOString(),
        recipients: [
          {
            email: signerEmail,
            signedAt: new Date().toISOString(),
            signingStatus: 'SIGNED',
            rejectionReason: null,
          },
        ],
      },
    }),
  });
  expect(response.status).toBe(200);

  await page.goto(page.url());

  await expect(page.getByText('✓ Signé').first()).toBeVisible();
  await expect(page.getByText('Signé').first()).toBeVisible();
});
