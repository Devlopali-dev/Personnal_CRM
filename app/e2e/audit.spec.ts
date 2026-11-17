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

test('student CRUD is traced in the audit journal (create, update, archive)', async ({ page }) => {
  test.setTimeout(90000);
  await login(page);

  const email = `luc.${suffix}@example.com`;

  await page.getByRole('link', { name: 'Étudiants' }).click();
  await page.getByRole('button', { name: /Nouvel étudiant/i }).click();
  await expect(page).toHaveURL(/\/students\/new$/);

  await page.getByLabel('Prénom').fill(`Luc-${suffix}`);
  await page.getByLabel('Nom', { exact: true }).fill('Bernard');
  await page.getByLabel('Email').fill(email);
  await page.getByRole('button', { name: /Créer l’étudiant/i }).click();

  await expect(page).toHaveURL(/\/students\/([0-9a-f-]+)$/);
  const studentId = page.url().match(/\/students\/([0-9a-f-]+)$/)![1];

  await page.getByRole('link', { name: /Modifier/i }).click();
  await expect(page).toHaveURL(/\/edit$/);
  await page.getByLabel('Ville').fill('Marseille');
  await page.getByRole('button', { name: /Enregistrer/i }).click();
  await expect(page).toHaveURL(new RegExp(`/students/${studentId}$`));

  await page.getByRole('button', { name: /Archiver/i }).click();
  await expect(page).toHaveURL(/\/students$/);

  await page.getByRole('link', { name: 'Administration' }).click();
  await page.getByRole('button', { name: /Journal d.audit/i }).click();
  await expect(page).toHaveURL(/\/admin\/audit$/);
  await expect(page.getByRole('heading', { name: /Journal d.audit/ })).toBeVisible();

  const studentRows = page.locator('tbody tr', { hasText: studentId });
  await expect(studentRows).toHaveCount(3);

  const createRow = studentRows.filter({ hasText: 'Création' });
  await expect(createRow).toHaveCount(1);
  await expect(createRow.getByText('Étudiant')).toBeVisible();
  await expect(createRow.getByText(email)).toBeVisible();
  await expect(createRow.getByText('Bernard')).toBeVisible();
  await expect(createRow.locator('td').nth(1)).not.toHaveText('—');

  const updateRow = studentRows.filter({ hasText: 'Modification' });
  await expect(updateRow).toHaveCount(1);
  await expect(updateRow.getByText('Étudiant')).toBeVisible();

  const archiveRow = studentRows.filter({ hasText: 'Archivage' });
  await expect(archiveRow).toHaveCount(1);
  await expect(archiveRow.getByText('Étudiant')).toBeVisible();
});
