import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/db';
import { getAuthentikConfig, oidcEndpoint } from '@/lib/authentik';
import { adminAccountExists } from '@/lib/auth';
import { config } from '@/lib/config';
import { getIronSession, type SessionOptions } from 'iron-session';
import type { SessionData } from '@/lib/session';

const sessionOptions: SessionOptions = {
  cookieName: 'eco_session',
  password: config.sessionSecret,
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  },
};

function loginRedirect(message: string): NextResponse {
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(message)}`, config.appUrl));
}

export async function GET(request: Request) {
  const authentikConfig = await getAuthentikConfig();
  if (!authentikConfig.enabled) {
    return loginRedirect('authentik_disabled');
  }

  if (!(await adminAccountExists())) {
    return NextResponse.redirect(new URL('/setup', config.appUrl));
  }

  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const error = url.searchParams.get('error');

  if (error || !code) {
    return loginRedirect('authentik_denied');
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get('authentik_state')?.value;
  const verifier = cookieStore.get('authentik_pkce')?.value;

  if (!expectedState || !verifier || state !== expectedState) {
    return loginRedirect('invalid_state');
  }

  cookieStore.delete('authentik_state');
  cookieStore.delete('authentik_pkce');

  // Échange du code contre des tokens
  const tokenParams = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: authentikConfig.redirectUri,
    client_id: authentikConfig.clientId,
    client_secret: authentikConfig.clientSecret,
    code_verifier: verifier,
  });

  let tokenResponse: Response;
  try {
    tokenResponse = await fetch(await oidcEndpoint('/protocol/openid-connect/token'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenParams.toString(),
    });
  } catch {
    return loginRedirect('token_exchange_failed');
  }

  if (!tokenResponse.ok) {
    return loginRedirect('token_exchange_failed');
  }

  const tokens = (await tokenResponse.json()) as { access_token?: string };
  if (!tokens.access_token) {
    return loginRedirect('token_exchange_failed');
  }

  // Récupération des informations utilisateur
  let userinfo: { sub?: string; email?: string; name?: string; preferred_username?: string };
  try {
    const infoResponse = await fetch(await oidcEndpoint('/protocol/openid-connect/userinfo'), {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!infoResponse.ok) {
      return loginRedirect('userinfo_failed');
    }
    userinfo = (await infoResponse.json()) as typeof userinfo;
  } catch {
    return loginRedirect('userinfo_failed');
  }

  const email = userinfo.email?.toLowerCase();
  if (!email) {
    return loginRedirect('no_email');
  }

  // Recherche ou création de l'utilisateur (liaison par email)
  let user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    user = await prisma.user.create({
      data: { email, name: userinfo.name ?? userinfo.preferred_username ?? email, role: 'ASSISTANT' },
    });
  }

  await prisma.authIdentity.upsert({
    where: { userId_provider: { userId: user.id, provider: 'authentik' } },
    update: { providerId: userinfo.sub ?? null, isVerified: true },
    create: {
      userId: user.id,
      provider: 'authentik',
      email,
      providerId: userinfo.sub ?? null,
      isVerified: true,
    },
  });

  // Création de la session
  const session = await getIronSession<SessionData>(cookieStore, sessionOptions);
  session.userId = user.id;
  session.email = user.email;
  session.name = user.name;
  session.role = user.role;
  session.isLoggedIn = true;
  await session.save();

  return NextResponse.redirect(new URL('/', config.appUrl));
}
