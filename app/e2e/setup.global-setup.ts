import { execSync } from 'node:child_process';
import path from 'node:path';
import { Client } from 'pg';

// Base vierge dédiée au wizard /setup : recréée à chaque run (drop + create)
// puis migrée SANS seed — aucun compte admin n'existe donc /login → /setup.
const DEFAULT_URL = 'postgresql://eco:eco@localhost:5432/eco_formation_setup';

function parseDatabaseUrl(connectionString: string) {
  const url = new URL(connectionString);
  const database = decodeURIComponent(url.pathname.slice(1));
  const maintenanceUrl = new URL(url);
  maintenanceUrl.pathname = '/postgres';
  return { database, maintenanceUrl: maintenanceUrl.toString() };
}

async function ensureFreshDatabase() {
  const connectionString = process.env.DATABASE_URL ?? DEFAULT_URL;
  const { database, maintenanceUrl } = parseDatabaseUrl(connectionString);

  const client = new Client({ connectionString: maintenanceUrl, connectionTimeoutMillis: 10_000 });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${database}"`);
  } finally {
    await client.end();
  }
}

async function main() {
  await ensureFreshDatabase();
  const appRoot = path.resolve(__dirname, '..');
  execSync('npx prisma migrate deploy', {
    cwd: appRoot,
    stdio: 'inherit',
    env: { ...process.env, DATABASE_URL: process.env.DATABASE_URL ?? DEFAULT_URL },
  });
}

export default main;
