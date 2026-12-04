import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';

const ALGORITHM = 'aes-256-gcm';
const VERSION = 'v1';

// Clé maîtresse : SECRETS_MASTER_KEY (env) sinon dérivée de SESSION_SECRET.
// ATTENTION : sans SECRETS_MASTER_KEY dédiée, changer SESSION_SECRET rend
// les valeurs déjà chiffrées en base indéchiffrables.
function masterKey(): Buffer {
  const raw =
    process.env.SECRETS_MASTER_KEY && process.env.SECRETS_MASTER_KEY.length >= 16
      ? process.env.SECRETS_MASTER_KEY
      : process.env.SESSION_SECRET ?? 'dev-only-session-secret-change-me-0123456789abcdef';
  return createHash('sha256').update(raw).digest();
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv(ALGORITHM, masterKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${VERSION}:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptSecret(payload: string): string {
  const [version, ivB64, tagB64, dataB64] = payload.split(':');
  if (version !== VERSION || !ivB64 || !tagB64 || !dataB64) {
    throw new Error('Payload de secret invalide.');
  }
  const decipher = createDecipheriv(ALGORITHM, masterKey(), Buffer.from(ivB64, 'base64'));
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
