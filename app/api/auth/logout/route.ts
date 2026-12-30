import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  buildClearSessionCookieHeader,
  hashToken,
  isHttpsRequest,
  SESSION_COOKIE_NAME,
  verifyCsrfRequest,
} from '@/lib/auth';
import { getDb } from '@/lib/db';

export async function POST(req: Request) {
  const csrfOk = await verifyCsrfRequest(req);
  if (!csrfOk) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (raw) {
    const db = await getDb();
    await db.prepare('DELETE FROM admin_sessions WHERE token_hash = ?').bind(hashToken(decodeURIComponent(raw))).run();
  }

  const isHttps = await isHttpsRequest();
  const res = NextResponse.json({ ok: true });
  res.headers.append('Set-Cookie', buildClearSessionCookieHeader(isHttps));
  return res;
}
