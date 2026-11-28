import { defineConfig, devices } from '@playwright/test';

// Config dédiée au wizard de première connexion (/setup) : elle tourne contre
// une base VIERGE (aucun admin) créée et migrée par e2e/setup.global-setup.ts.
// La suite principale (playwright.config.ts) reste sur la base seedée.
export default defineConfig({
  testDir: './e2e',
  testMatch: /setup\.spec\.ts/,
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  outputDir: 'playwright-report-setup/',
  use: {
    baseURL: process.env.APP_URL ?? 'http://localhost:3100',
    trace: 'on-first-retry',
    navigationTimeout: 180_000,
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
  globalSetup: './e2e/setup.global-setup.ts',
  webServer: {
    command: 'npm run dev -- -p 3100',
    // Readiness par port TCP (pas de requête HTTP) : la base est créée par
    // globalSetup APRÈS le démarrage du serveur — un health-check HTTP sur
    // /login bloquerait (DB inexistante → 500) avant que globalSetup s'exécute.
    port: 3100,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});
