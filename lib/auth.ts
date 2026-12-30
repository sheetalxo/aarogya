import crypto from 'node:crypto';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { getDb, getDefaultPharmacyId, type DbClient } from '@/lib/db';
import type { AdminRole, AdminUserSafe } from '@/lib/types';

export const SESSION_COOKIE_NAME = 'pharmacy_admin_session';
const SESSION_TTL_HOURS = 24 * 7; // 7 days
const MAX_FAILED_ATTEMPTS = 6;
const LOCKOUT_MINUTES = 15;

// In-memory sliding window IP rate limiter for auth endpoints
const ipAttempts = new Map<string, { count: number; resetAt: number }>();

export function checkAuthRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const windowMs = 10 * 60 * 1000;
  const maxRequests = 20;
  const entry = ipAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    ipAttempts.set(ip, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxRequests) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.resetAt - now) / 1000) };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  const storedBuf = Buffer.from(hexKey, 'hex');
  if (storedBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(storedBuf, derived);
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function getClientIpFromHeaders(hdrs: Headers): string {
  const fwd = hdrs.get('cf-connecting-ip') || hdrs.get('x-forwarded-for') || '';
  return fwd.split(',')[0]?.trim().slice(0, 64) || 'local';
}

export async function isHttpsRequest(): Promise<boolean> {
  const hdrs = await headers();
  const proto = hdrs.get('x-forwarded-proto') || '';
  if (proto.toLowerCase().includes('https')) return true;
  const host = hdrs.get('host') || '';
  if (host.includes('localhost') || host.startsWith('127.0.0.1')) return false;
  return process.env.NODE_ENV === 'production';
}

export function buildSessionSetCookieHeader(token: string, maxAgeSec: number, isHttps: boolean): string {
  const attrs = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) {
    attrs.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    attrs.push('SameSite=Lax');
  }
  return attrs.join('; ');
}

export function buildClearSessionCookieHeader(isHttps: boolean): string {
  return buildSessionSetCookieHeader('', 0, isHttps);
}

export async function verifyCsrfRequest(req: Request): Promise<boolean> {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  // Accept explicit custom header from our same-origin fetch client
  const xRequestedWith = req.headers.get('x-requested-with');
  if (xRequestedWith && xRequestedWith.toLowerCase() === 'fetch') return true;

  // Or verify Origin matches forwarded host / host
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost === host) return true;
    } catch {
      return false;
    }
  }
  return false;
}

export async function createSession(
  db: DbClient,
  userId: string,
  pharmacyId: string,
  ipAddress: string,
  userAgent: string
): Promise<{ token: string; expiresAt: string; maxAgeSec: number }> {
  const token = generateSessionToken();
  const tokenHash = hashToken(token);
  const maxAgeSec = SESSION_TTL_HOURS * 3600;
  const expiresAt = new Date(Date.now() + maxAgeSec * 1000).toISOString();
  const id = `ses_${crypto.randomUUID()}`;

  await db
    .prepare(
      `INSERT INTO admin_sessions (id, user_id, pharmacy_id, token_hash, expires_at, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(id, userId, pharmacyId, tokenHash, expiresAt, ipAddress.slice(0, 64), userAgent.slice(0, 240))
    .run();

  return { token, expiresAt, maxAgeSec };
}

export interface AuthSessionContext {
  user: AdminUserSafe;
  pharmacyId: string;
  sessionId: string;
}

export async function getSessionContext(): Promise<AuthSessionContext | null> {
  try {
    const cookieStore = await cookies();
    const rawCookie = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!rawCookie) return null;

    const token = decodeURIComponent(rawCookie);
    const tokenHash = hashToken(token);
    const db = await getDb();

    const row = await db
      .prepare(
        `SELECT s.id AS session_id, s.pharmacy_id, s.expires_at,
                u.id AS user_id, u.email, u.full_name, u.role, u.is_active, u.last_login_at, u.created_at
         FROM admin_sessions s
         INNER JOIN admin_users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND u.is_active = 1
         LIMIT 1`
      )
      .bind(tokenHash)
      .first<{
        session_id: string;
        pharmacy_id: string;
        expires_at: string;
        user_id: string;
        email: string;
        full_name: string;
        role: AdminRole;
        is_active: number;
        last_login_at: string | null;
        created_at: string;
      }>();

    if (!row) return null;
    if (new Date(row.expires_at).getTime() <= Date.now()) {
      await db.prepare('DELETE FROM admin_sessions WHERE id = ?').bind(row.session_id).run();
      return null;
    }

    return {
      sessionId: row.session_id,
      pharmacyId: row.pharmacy_id,
      user: {
        id: row.user_id,
        pharmacy_id: row.pharmacy_id,
        email: row.email,
        full_name: row.full_name,
        role: row.role,
        is_active: row.is_active,
        last_login_at: row.last_login_at,
        created_at: row.created_at,
      },
    };
  } catch {
    return null;
  }
}

export async function requireAdminApi(
  req: Request,
  allowedRoles?: AdminRole[]
): Promise<{ ctx: AuthSessionContext } | { response: NextResponse }> {
  const csrfOk = await verifyCsrfRequest(req);
  if (!csrfOk) {
    return { response: NextResponse.json({ error: 'Invalid request origin.' }, { status: 403 }) };
  }

  const ctx = await getSessionContext();
  if (!ctx) {
    return { response: NextResponse.json({ error: 'Authentication required.' }, { status: 401 }) };
  }

  if (allowedRoles && !allowedRoles.includes(ctx.user.role)) {
    return { response: NextResponse.json({ error: 'Insufficient permissions.' }, { status: 403 }) };
  }

  return { ctx };
}

export async function getAuthBootstrapState(): Promise<{
  needsSetup: boolean;
  hasEnvPasscode: boolean;
  pharmacyId: string;
  pharmacyName: string;
}> {
  const db = await getDb();
  const pharmacyId = await getDefaultPharmacyId(db);
  const pharmacy = await db
    .prepare('SELECT name FROM pharmacies WHERE id = ? LIMIT 1')
    .bind(pharmacyId)
    .first<{ name: string }>();
  const countRow = await db
    .prepare('SELECT COUNT(*) AS cnt FROM admin_users WHERE pharmacy_id = ?')
    .bind(pharmacyId)
    .first<{ cnt: number }>();

  const envPass = process.env.ADMIN_PASSWORD?.trim();
  return {
    needsSetup: (countRow?.cnt ?? 0) === 0 && !envPass,
    hasEnvPasscode: Boolean(envPass),
    pharmacyId,
    pharmacyName: pharmacy?.name || 'Pharmacy Store',
  };
}

export async function recordFailedAttempt(db: DbClient, userId: string, currentAttempts: number): Promise<string | null> {
  const next = currentAttempts + 1;
  let lockedUntil: string | null = null;
  if (next >= MAX_FAILED_ATTEMPTS) {
    lockedUntil = new Date(Date.now() + LOCKOUT_MINUTES * 60 * 1000).toISOString();
  }
  await db
    .prepare('UPDATE admin_users SET failed_attempts = ?, locked_until = ?, updated_at = ? WHERE id = ?')
    .bind(next, lockedUntil, new Date().toISOString(), userId)
    .run();
  return lockedUntil;
}

export async function clearFailedAttempts(db: DbClient, userId: string): Promise<void> {
  await db
    .prepare('UPDATE admin_users SET failed_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ? WHERE id = ?')
    .bind(new Date().toISOString(), new Date().toISOString(), userId)
    .run();
}

export async function writeAuditLog(
  db: DbClient,
  params: {
    pharmacyId: string;
    adminUserId: string | null;
    action: string;
    entityType: string;
    entityId?: string;
    details?: Record<string, unknown>;
    ipAddress?: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO audit_logs (id, pharmacy_id, admin_user_id, action, entity_type, entity_id, details_json, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      `aud_${crypto.randomUUID()}`,
      params.pharmacyId,
      params.adminUserId,
      params.action,
      params.entityType,
      params.entityId || '',
      JSON.stringify(params.details || {}),
      (params.ipAddress || '').slice(0, 64)
    )
    .run();
}
