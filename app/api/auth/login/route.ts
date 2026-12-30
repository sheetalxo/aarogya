import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildSessionSetCookieHeader,
  checkAuthRateLimit,
  clearFailedAttempts,
  createSession,
  getClientIpFromHeaders,
  hashPassword,
  isHttpsRequest,
  recordFailedAttempt,
  verifyCsrfRequest,
  verifyPassword,
  writeAuditLog,
} from '@/lib/auth';
import { getDb, getDefaultPharmacyId } from '@/lib/db';
import type { AdminRole } from '@/lib/types';

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address').max(160).transform((v) => v.toLowerCase()),
  password: z.string().min(1, 'Enter your password').max(128),
});

function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: Request) {
  const csrfOk = await verifyCsrfRequest(req);
  if (!csrfOk) {
    return NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 });
  }

  const ip = getClientIpFromHeaders(req.headers);
  const rl = checkAuthRateLimit(ip);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many login attempts. Please wait ${rl.retryAfterSec} seconds.` },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Enter email and password.' },
      { status: 400 }
    );
  }

  const db = await getDb();
  const defaultPharmacyId = await getDefaultPharmacyId(db);
  const envPass = process.env.ADMIN_PASSWORD?.trim();

  let user = await db
    .prepare(
      `SELECT id, pharmacy_id, email, full_name, password_hash, role, is_active, failed_attempts, locked_until
       FROM admin_users
       WHERE email = ?
       LIMIT 1`
    )
    .bind(parsed.data.email)
    .first<{
      id: string;
      pharmacy_id: string;
      email: string;
      full_name: string;
      password_hash: string;
      role: AdminRole;
      is_active: number;
      failed_attempts: number;
      locked_until: string | null;
    }>();

  // Optional env passcode override (creates/syncs owner row in DB for session integrity)
  if (envPass && timingSafeStringEqual(parsed.data.password, envPass)) {
    if (!user) {
      const id = `usr_${crypto.randomUUID()}`;
      const hash = await hashPassword(envPass);
      const now = new Date().toISOString();
      await db
        .prepare(
          `INSERT INTO admin_users (id, pharmacy_id, email, full_name, password_hash, role, is_active, created_at, updated_at)
           VALUES (?, ?, ?, 'Pharmacy Owner', ?, 'owner', 1, ?, ?)`
        )
        .bind(id, defaultPharmacyId, parsed.data.email, hash, now, now)
        .run();
      user = {
        id,
        pharmacy_id: defaultPharmacyId,
        email: parsed.data.email,
        full_name: 'Pharmacy Owner',
        password_hash: hash,
        role: 'owner',
        is_active: 1,
        failed_attempts: 0,
        locked_until: null,
      };
    }
    await clearFailedAttempts(db, user.id);
    const session = await createSession(db, user.id, user.pharmacy_id, ip, req.headers.get('user-agent') || '');
    await writeAuditLog(db, {
      pharmacyId: user.pharmacy_id,
      adminUserId: user.id,
      action: 'admin_login',
      entityType: 'admin_session',
      entityId: user.id,
      details: { via: 'env_passcode' },
      ipAddress: ip,
    });
    const isHttps = await isHttpsRequest();
    const res = NextResponse.json({
      ok: true,
      user: { id: user.id, pharmacy_id: user.pharmacy_id, email: user.email, full_name: user.full_name, role: user.role },
    });
    res.headers.append('Set-Cookie', buildSessionSetCookieHeader(session.token, session.maxAgeSec, isHttps));
    return res;
  }

  if (!user || user.is_active !== 1) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    return NextResponse.json(
      { error: 'Account temporarily locked after multiple failed attempts. Try again later.' },
      { status: 423 }
    );
  }

  const ok = await verifyPassword(parsed.data.password, user.password_hash);
  if (!ok) {
    await recordFailedAttempt(db, user.id, user.failed_attempts);
    await writeAuditLog(db, {
      pharmacyId: user.pharmacy_id,
      adminUserId: user.id,
      action: 'admin_login_failed',
      entityType: 'admin_user',
      entityId: user.id,
      details: { email: user.email },
      ipAddress: ip,
    });
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  await clearFailedAttempts(db, user.id);
  const session = await createSession(db, user.id, user.pharmacy_id, ip, req.headers.get('user-agent') || '');
  await writeAuditLog(db, {
    pharmacyId: user.pharmacy_id,
    adminUserId: user.id,
    action: 'admin_login',
    entityType: 'admin_session',
    entityId: user.id,
    ipAddress: ip,
  });

  const isHttps = await isHttpsRequest();
  const res = NextResponse.json({
    ok: true,
    user: { id: user.id, pharmacy_id: user.pharmacy_id, email: user.email, full_name: user.full_name, role: user.role },
  });
  res.headers.append('Set-Cookie', buildSessionSetCookieHeader(session.token, session.maxAgeSec, isHttps));
  return res;
}
