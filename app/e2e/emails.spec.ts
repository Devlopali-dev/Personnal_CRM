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

test('admin manages an email template and records a simulated send', async ({ page }) => {
  test.setTimeout(120000);
  await login(page);

  const firstName = `Mail-${suffix}`;
  const lastName = 'Test';
  const email = `mail.${suffix}@example.com`;
  const templateName = `Convocation ${suffix}`;
  const subject = 'Convocation de formation';

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await page.getByRole('button', { name: /Nouvel étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/new$/);
  await page.getByLabel('Prénom').fill(firstName);
  await page.getByLabel('Nom', { exact: true }).fill(lastName);
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: /Créer l’étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/([0-9a-f-]+)$/);

  await page.getByRole('link', { name: 'Emails' }).click();
  await expect(page).toHaveURL(/\/emails$/);
  await page.getByRole('button', { name: /Nouveau modèle/i }).click();
  await expect(page).toHaveURL(/\/emails\/new$/);

  await page.locator('#name').fill(templateName);
  await page.locator('#subject').fill(subject);
  await page.locator('#body').fill('Bonjour {{prenom}},\n\nDébut de la formation le 1er décembre.');
  await page.locator('#variables').fill('{{prenom}}\n{{nom}}\n{{email}}');
  await page.getByRole('button', { name: /Créer le modèle/i }).click();

  await expect(page).toHaveURL(/\/emails\/[0-9a-f-]+$/);
  const templateId = page.url().match(/\/emails\/([0-9a-f-]+)$/)![1];
  await expect(page.getByRole('heading', { name: new RegExp(templateName) })).toBeVisible();
  await expect(page.getByText('Début de la formation le 1er décembre.')).toBeVisible();

  await page.goto(page.url());

  await page.getByLabel('Étudiant destinataire').selectOption({ label: `${lastName} ${firstName} — ${email}` });
  await page.getByRole('button', { name: 'Envoyer', exact: true }).click();

  await expect(page).toHaveURL(new RegExp(`/emails/${templateId}$`));
  await expect(page.getByRole('cell', { name: new RegExp(`${lastName} ${firstName}`) })).toBeVisible();
  await expect(page.getByRole('cell', { name: new RegExp(subject) })).toBeVisible();
  await expect(page.getByText('Envoyé')).toBeVisible();

  await page.goto(page.url());

  await page.getByRole('button', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/emails\/[0-9a-f-]+\/edit$/);
  await page.locator('#body').fill('Bonjour {{prenom}},\n\nNouvelle version du corps.');
  await page.getByRole('button', { name: /Enregistrer/i }).click();

  await expect(page).toHaveURL(new RegExp(`/emails/${templateId}$`));
  await expect(page.getByText('Nouvelle version du corps.')).toBeVisible();

  await page.getByRole('link', { name: 'Administration' }).click();
  await page.getByRole('link', { name: /Journal d.audit/i }).click();
  await expect(page).toHaveURL(/\/admin\/audit$/);
  await expect(page.getByRole('cell', { name: /Modèle d.?email/ }).first()).toBeVisible();
  await expect(page.getByRole('cell', { name: /Envoi d.?email/ }).first()).toBeVisible();

  await page.getByRole('link', { name: 'Emails' }).click();
  await expect(page).toHaveURL(/\/emails$/);
  await page.getByRole('link', { name: templateName }).first().click();
  await expect(page).toHaveURL(new RegExp(`/emails/${templateId}$`));

  await page.getByRole('button', { name: /Archiver/i }).click();
  await expect(page).toHaveURL(/\/emails$/);
  await expect(page.getByRole('link', { name: templateName }).first()).toBeVisible();
  await expect(page.getByText('Archivé').first()).toBeVisible();
});
