import { test, expect } from '@playwright/test';
import { spawn } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';

const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@exemple.fr';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'ChangeMe123!';
const suffix = Date.now().toString(36);
const prefix = `worker.e2e.${suffix}.`;

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Adresse email').fill(ADMIN_EMAIL);
  await page.getByLabel('Mot de passe').fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL('/');
}

// Rejoue le clic de submit jusqu'à ce que l'état "Envoi…" prouve que l'action
// serveur a démarré (le submit avant hydratation est ignoré en Next 16).
async function submitUntilPending(page: import('@playwright/test').Page, button: RegExp) {
  await expect(async () => {
    await page.getByRole('button', { name: button }).click();
    await page.waitForFunction(
      () => [...document.querySelectorAll('button')].some((b) => b.textContent?.includes('Envoi')),
      { polling: 50, timeout: 2000 },
    );
  }).toPass({ timeout: 15_000 });
}

test('admin crée une tâche et un webhook PENDING puis le worker interne les traite', async ({ page }) => {
  test.setTimeout(180000);
  await login(page);

  const taskType = `${prefix}unknown`;
  const eventType = `${prefix}order.created`;

  // Serveur HTTP local qui reçoit le webhook sortant envoyé par le worker.
  const received: string[] = [];
  const server = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => {
      received.push(body);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
    });
  });
  const port = await new Promise<number>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve((server.address() as { port: number }).port)),
  );
  const targetUrl = `http://127.0.0.1:${port}/hooks/worker-e2e`;

  // 1. Créer une tâche PENDING via l'interface.
  await page.goto('/automations/tasks');
  await expect(page).toHaveURL(/\/automations\/tasks$/);
  await page.getByRole('button', { name: /Cr.er une t.che/i }).click();
  await expect(page).toHaveURL(/\/automations\/tasks\/new$/);

  await page.locator('#type').fill(taskType);
  await page.locator('#payload').fill(JSON.stringify({ year: 2026 }));
  await submitUntilPending(page, /Cr.er la t.che/);
  await expect(page).toHaveURL(/\/automations\/tasks\/[0-9a-f-]+$/);
  const taskId = page.url().match(/\/automations\/tasks\/([0-9a-f-]+)$/)![1];
  await expect(page.getByRole('heading', { name: new RegExp(taskType) })).toBeVisible();
  await expect(page.locator('dl').getByText('En attente')).toBeVisible();

  // 2. Créer un webhook PENDING vers notre serveur local.
  await page.goto('/automations/deliveries');
  await expect(page).toHaveURL(/\/automations\/deliveries$/);
  await page.getByRole('button', { name: /Simuler un envoi/i }).click();
  await expect(page).toHaveURL(/\/automations\/deliveries\/new$/);

  await page.locator('#eventType').fill(eventType);
  await page.locator('#targetUrl').fill(targetUrl);
  await page.locator('#payload').fill(JSON.stringify({ amount: 99, currency: 'EUR' }));
  await submitUntilPending(page, /Simuler l.envoi/);
  await expect(page).toHaveURL(/\/automations\/deliveries\/[0-9a-f-]+$/);
  const deliveryId = page.url().match(/\/automations\/deliveries\/([0-9a-f-]+)$/)![1];
  await expect(page.getByRole('heading', { name: new RegExp(eventType) })).toBeVisible();
  await expect(page.locator('dl').getByText('En attente')).toBeVisible();

  // 3. Lancer un vrai worker interne, limité à notre préfixe unique pour ne pas
  // interférer avec les specs parallèles.
  let workerOutput = '';
  const worker = spawn(
    path.resolve(process.cwd(), 'node_modules', '.bin', 'tsx'),
    ['--conditions=react-server', 'scripts/worker.ts'],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        WORKER_INTERVAL_MS: '1000',
        WORKER_TASK_TYPE_PREFIX: prefix,
        WORKER_EVENT_TYPE_PREFIX: prefix,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    },
  );
  worker.stdout?.on('data', (chunk) => (workerOutput += String(chunk)));
  worker.stderr?.on('data', (chunk) => (workerOutput += String(chunk)));

  try {
    // Attendre que le premier cycle soit terminé (preuve que le worker est opérationnel).
    await expect.poll(() => workerOutput, { timeout: 60_000 }).toContain('Cycle :');

    // 4. La tâche sans handler doit passer à l'état FAILED.
    await expect
      .poll(
        async () => {
          await page.goto(`/automations/tasks/${taskId}`);
          return page.locator('dl').getByText('⚠ Échec').isVisible();
        },
        { timeout: 60_000 },
      )
      .toBe(true);
    await expect(page.locator('dl').getByText(/Aucun handler pour le type/)).toBeVisible();

    // 5. Le webhook doit être délivré au serveur local.
    await expect
      .poll(
        async () => {
          await page.goto(`/automations/deliveries/${deliveryId}`);
          return page.locator('dl').getByText('✓ Livré').isVisible();
        },
        { timeout: 60_000 },
      )
      .toBe(true);
    await expect(page.locator('dl').getByText(targetUrl)).toBeVisible();
    await expect(page.locator('pre').getByText('"amount": 99')).toBeVisible();

    // 6. Le serveur local a bien reçu le payload une seule fois.
    expect(received).toHaveLength(1);
    expect(JSON.parse(received[0])).toEqual({ amount: 99, currency: 'EUR' });
  } finally {
    worker.kill('SIGTERM');
    server.close();
  }
});
