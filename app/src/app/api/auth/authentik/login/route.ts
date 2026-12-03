import { redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { getAuthentikConfig, oidcEndpoint } from '@/lib/authentik';
import { adminAccountExists } from '@/lib/auth';

function base64UrlEncode(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64url');
}

function randomState(): string {
  return base64UrlEncode(crypto.getRandomValues(new Uint8Array(16)));
}

export async function GET() {
  const authentikConfig = await getAuthentikConfig();
  if (!authentikConfig.enabled) {
    redirect('/login?error=authentik_disabled');
  }

  if (!(await adminAccountExists())) {
    redirect('/setup');
  }

  const verifier = base64UrlEncode(crypto.getRandomValues(new Uint8Array(32)));
  const challenge = base64UrlEncode(
    new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))),
  );
  const state = randomState();

  const cookieStore = await cookies();
  cookieStore.set('authentik_pkce', verifier, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });
  cookieStore.set('authentik_state', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });

  const params = new URLSearchParams({
    client_id: authentikConfig.clientId,
    redirect_uri: authentikConfig.redirectUri,
    response_type: 'code',
    scope: 'openid profile email',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  });

  redirect(`${await oidcEndpoint('/protocol/openid-connect/auth')}?${params.toString()}`);
}
