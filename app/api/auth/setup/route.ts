import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildSessionSetCookieHeader,
  checkAuthRateLimit,
  createSession,
  getAuthBootstrapState,
  getClientIpFromHeaders,
  hashPassword,
  isHttpsRequest,
  verifyCsrfRequest,
  writeAuditLog,
} from '@/lib/auth';
import { getDb } from '@/lib/db';

const setupSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter your full name').max(120),
  email: z.string().trim().email('Enter a valid email address').max(160).transform((v) => v.toLowerCase()),
  password: z.string().min(8, 'Password must be at least 8 characters').max(128),
});

export async function POST(req: Request) {
  const csrfOk = await verifyCsrfRequest(req);
  if (!csrfOk) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ip = getClientIpFromHeaders(req.headers);
  const rl = checkAuthRateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${rl.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  const bootstrap = await getAuthBootstrapState();
  if (!bootstrap.needsSetup) {
    return NextResponse.json(
      { error: 'Admin account has already been configured. Please sign in.' },
      { status: 409 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = setupSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid setup fields.' },
      { status: 400 }
    );
  }

  const db = await getDb();
  const recheck = await db
    .prepare('SELECT COUNT(*) AS cnt FROM admin_users WHERE pharmacy_id = ?')
    .bind(bootstrap.pharmacyId)
    .first<{ cnt: number }>();

  if ((recheck?.cnt ?? 0) > 0) {
    return NextResponse.json({ error: 'Admin account already exists.' }, { status: 409 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const userId = `usr_${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await db
    .prepare(
      `INSERT INTO admin_users (id, pharmacy_id, email, full_name, password_hash, role, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'owner', 1, ?, ?)`
    )
    .bind(userId, bootstrap.pharmacyId, parsed.data.email, parsed.data.fullName, passwordHash, now, now)
    .run();

  const userAgent = req.headers.get('user-agent') || '';
  const session = await createSession(db, userId, bootstrap.pharmacyId, ip, userAgent);

  await writeAuditLog(db, {
    pharmacyId: bootstrap.pharmacyId,
    adminUserId: userId,
    action: 'admin_setup_completed',
    entityType: 'admin_user',
    entityId: userId,
    details: { email: parsed.data.email },
    ipAddress: ip,
  });

  const isHttps = await isHttpsRequest();
  const res = NextResponse.json({
    ok: true,
    user: {
      id: userId,
      pharmacy_id: bootstrap.pharmacyId,
      email: parsed.data.email,
      full_name: parsed.data.fullName,
      role: 'owner',
    },
  });
  res.headers.append('Set-Cookie', buildSessionSetCookieHeader(session.token, session.maxAgeSec, isHttps));
  return res;
}
