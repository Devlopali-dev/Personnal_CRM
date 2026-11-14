import 'server-only';

export const authentikConfig = {
  enabled: process.env.AUTHENTIK_ENABLED === 'true',
  issuer: process.env.AUTHENTIK_ISSUER ?? '',
  clientId: process.env.AUTHENTIK_CLIENT_ID ?? '',
  clientSecret: process.env.AUTHENTIK_CLIENT_SECRET ?? '',
  redirectUri:
    process.env.AUTHENTIK_REDIRECT_URI ??
    `${process.env.APP_URL ?? 'http://localhost:3000'}/api/auth/authentik/callback`,
};

export function oidcEndpoint(path: string): string {
  const issuer = authentikConfig.issuer.replace(/\/$/, '');
  return `${issuer}${path}`;
}
