import { test, expect } from '@playwright/test';
import { createHash, randomBytes } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

// S'exécute contre la base seedée (compte admin existant). Le reset est testé
// sur un utilisateur jetable créé par le spec : on ne touche jamais au mot de
// passe du compte admin seedé, sinon les autres specs échoueraient.
let db: PrismaClient | null = null;
function getDb(): PrismaClient {
  if (!db) {
    const connectionString =
      process.env.DATABASE_URL ?? 'postgresql://eco:eco@localhost:5432/eco_formation';
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  }
  return db;
}

function uniqueEmail(prefix: string): string {
  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}.${suffix}@example.com`;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

let userEmail = '';
let userId = '';

test.describe('Réinitialisation de mot de passe', () => {
  test.describe.configure({ mode: 'serial' });

  test.beforeAll(async () => {
    userEmail = uniqueEmail('pwdreset');
    const user = await getDb().user.create({
      data: { email: userEmail, name: 'Reset E2E', role: 'ASSISTANT' },
    });
    userId = user.id;
    await getDb().authIdentity.create({
      data: {
        userId,
        provider: 'local',
        email: userEmail,
        passwordHash: 'placeholder-non-valide',
        isVerified: true,
      },
    });
  });

  test.afterAll(async () => {
    if (userId) {
      await getDb().passwordResetToken.deleteMany({ where: { userId } });
      await getDb().user.delete({ where: { id: userId } });
    }
    if (db) {
      await db.$disconnect();
      db = null;
    }
  });

  test('email inconnu : réponse générique (pas d’énumération)', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.getByLabel('Adresse email').fill(uniqueEmail('inexistant'));
    await page.getByRole('button', { name: 'Envoyer le lien de réinitialisation' }).click();

    await expect(
      page.getByText('Si un compte local existe pour cet email', { exact: false }),
    ).toBeVisible();
  });

  test('email connu : message générique (fournisseur non configuré en e2e, aucun token créé)', async ({
    page,
  }) => {
    await page.goto('/forgot-password');
    await page.getByLabel('Adresse email').fill(userEmail);
    await page.getByRole('button', { name: 'Envoyer le lien de réinitialisation' }).click();

    await expect(
      page.getByText('Si un compte local existe pour cet email', { exact: false }),
    ).toBeVisible();
  });

  test('lien valide : nouveau mot de passe, auto-login puis connexion avec le nouveau mdp', async ({
    page,
  }) => {
    const raw = randomBytes(32).toString('base64url');
    await getDb().passwordResetToken.create({
      data: {
        userId,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });

    await page.goto(`/reset-password?token=${raw}`);
    await page.getByLabel('Nouveau mot de passe').fill('NouveauSecret42!');
    await page.getByLabel('Confirmer le mot de passe').fill('NouveauSecret42!');
    await page.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click();

    // Auto-login après le reset.
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();

    // Le token est à usage unique : un second passage est refusé.
    await page.goto(`/reset-password?token=${raw}`);
    await page.getByLabel('Nouveau mot de passe').fill('AutreMotDePasse42!');
    await page.getByLabel('Confirmer le mot de passe').fill('AutreMotDePasse42!');
    await page.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click();
    await expect(
      page.getByText('Ce lien de réinitialisation est invalide ou a expiré', { exact: false }),
    ).toBeVisible();

    // Connexion avec le nouveau mot de passe.
    await page.context().clearCookies();
    await page.goto('/login');
    await page.getByLabel('Adresse email').fill(userEmail);
    await page.getByLabel('Mot de passe').fill('NouveauSecret42!');
    await page.getByRole('button', { name: 'Se connecter' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Tableau de bord' })).toBeVisible();
  });

  test('token expiré : lien refusé', async ({ page }) => {
    const raw = randomBytes(32).toString('base64url');
    await getDb().passwordResetToken.create({
      data: {
        userId,
        tokenHash: hashToken(raw),
        expiresAt: new Date(Date.now() - 1000),
      },
    });

    await page.goto(`/reset-password?token=${raw}`);
    await page.getByLabel('Nouveau mot de passe').fill('MotDePasseExpire42!');
    await page.getByLabel('Confirmer le mot de passe').fill('MotDePasseExpire42!');
    await page.getByRole('button', { name: 'Enregistrer le nouveau mot de passe' }).click();
    await expect(
      page.getByText('Ce lien de réinitialisation est invalide ou a expiré', { exact: false }),
    ).toBeVisible();
  });
});
