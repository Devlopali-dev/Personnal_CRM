import 'server-only';
import { config } from './config';
import { getSetting } from './settings';

export async function getAuthentikConfig() {
  const [enabled, issuer, clientId, clientSecret, redirectUri] = await Promise.all([
    getSetting('AUTHENTIK_ENABLED'),
    getSetting('AUTHENTIK_ISSUER'),
    getSetting('AUTHENTIK_CLIENT_ID'),
    getSetting('AUTHENTIK_CLIENT_SECRET'),
    getSetting('AUTHENTIK_REDIRECT_URI'),
  ]);
  return {
    enabled: enabled === 'true',
    issuer,
    clientId,
    clientSecret,
    redirectUri:
      redirectUri || `${config.appUrl}/api/auth/authentik/callback`,
  };
}

export async function oidcEndpoint(path: string): Promise<string> {
  const { issuer } = await getAuthentikConfig();
  return `${issuer.replace(/\/$/, '')}${path}`;
}
