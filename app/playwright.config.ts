import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  // setup.spec.ts tourne exclusivement dans playwright.setup.config.ts contre
  // une base vierge ; son beforeAll vide les tables User/AuthIdentity, ce qui
  // détruirait le compte admin seedé de la suite principale.
  testIgnore: [/setup\.spec\.ts/],
  fullyParallel: true,
  workers: process.env.CI ? 4 : 6,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: process.env.APP_URL ?? 'http://localhost:3000',
    trace: 'on-first-retry',
  },
  expect: {
    timeout: 10_000,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:3000/login',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
    env: {
      DOCUMENSO_WEBHOOK_SECRET: process.env.DOCUMENSO_WEBHOOK_SECRET ?? 'e2e-documenso-secret',
      // Pas de RESEND_API_KEY : la suite e2e ne doit JAMAIS envoyer d'email
      // réel. Le fournisseur non configuré garde le chemin "envoi simulé"
      // (emails.spec) et requestPasswordReset renvoie son message générique.
      // Évite que l'overlay d'erreur de dev (prerendering "uncached data",
      // déclenché par connection()/fetch hors Suspense sous charge) monte un
      // portail qui intercepte les clics Playwright (flake auth.spec logout).
      NEXT_PRIVATE_DISABLE_DEV_OVERLAY_UX: '1',
    },
  },
});
