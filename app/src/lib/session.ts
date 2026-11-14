import 'server-only';
import { cookies } from 'next/headers';
import { connection } from 'next/server';
import { getIronSession, type IronSession, type SessionOptions } from 'iron-session';

export type SessionData = {
  userId: string;
  email: string;
  name?: string | null;
  role: string;
  isLoggedIn: boolean;
};

export const sessionOptions: SessionOptions = {
  cookieName: 'eco_session',
  password:
    process.env.SESSION_SECRET ?? 'dev-only-session-secret-change-me-0123456789abcdef',
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  },
};

export async function getSession(): Promise<IronSession<SessionData>> {
  await connection();
  const cookieStore = await cookies();
  return getIronSession<SessionData>(cookieStore, sessionOptions);
}

export async function createSession(data: Omit<SessionData, 'isLoggedIn'>): Promise<void> {
  const session = await getSession();
  session.userId = data.userId;
  session.email = data.email;
  session.name = data.name;
  session.role = data.role;
  session.isLoggedIn = true;
  await session.save();
}

export async function destroySession(): Promise<void> {
  const session = await getSession();
  session.destroy();
}
