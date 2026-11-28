import http from 'node:http';
import { AddressInfo } from 'node:net';

export const OIDC_STUB_PORT = Number(process.env.OIDC_STUB_PORT ?? 3456);

export const userinfo = {
  sub: 'sub-oidc-test',
  email: 'oidc.user@example.com',
  name: 'Utilisateur OIDC',
  preferredUsername: 'oidc.user',
};

let server: http.Server | null = null;

export function startOidcStub(): Promise<number> {
  if (server) return Promise.resolve(getOidcStubPort());

  server = http.createServer((req, res) => {
    const url = new URL(req.url ?? '/', `http://localhost:${OIDC_STUB_PORT}`);
    const path = url.pathname;

    if (path === '/protocol/openid-connect/auth') {
      const state = url.searchParams.get('state') ?? '';
      const redirectUri = url.searchParams.get('redirect_uri') ?? '/';
      const target = new URL(redirectUri);
      target.searchParams.set('code', 'fake-auth-code');
      target.searchParams.set('state', state);
      res.writeHead(302, { Location: target.toString() });
      res.end();
      return;
    }

    if (path === '/protocol/openid-connect/token') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          access_token: 'fake-access-token',
          token_type: 'Bearer',
          expires_in: 3600,
        }),
      );
      return;
    }

    if (path === '/protocol/openid-connect/userinfo') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          sub: userinfo.sub,
          email: userinfo.email,
          name: userinfo.name,
          preferred_username: userinfo.preferredUsername,
        }),
      );
      return;
    }

    res.writeHead(404);
    res.end();
  });

  return new Promise((resolve, reject) => {
    server!.listen(OIDC_STUB_PORT, '::', () => {
      resolve(getOidcStubPort());
    });
    server!.on('error', reject);
  });
}

export function stopOidcStub(): Promise<void> {
  if (!server) return Promise.resolve();
  const current = server;
  server = null;
  return new Promise((resolve) => {
    current.closeAllConnections?.();
    current.close(() => resolve());
  });
}

export function getOidcStubPort(): number {
  if (!server) return OIDC_STUB_PORT;
  return (server.address() as AddressInfo).port;
}
