import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

const pharmacistSchema = z.object({
  id: z.string().trim().optional(),
  full_name: z.string().trim().min(2).max(140),
  photo_url: z.string().trim().max(400).optional().default(''),
  registration_number: z.string().trim().max(100).optional().default(''),
  registration_authority: z.string().trim().max(140).optional().default('Uttar Pradesh Pharmacy Council'),
  qualification: z.string().trim().max(140).optional().default(''),
  contact_phone: z.string().trim().max(40).optional().default(''),
  contact_email: z.string().trim().max(140).optional().default(''),
  is_primary: z.boolean().optional().default(true),
  is_active: z.boolean().optional().default(true),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const db = await getDb();
  const rows = await db
    .prepare('SELECT * FROM pharmacists WHERE pharmacy_id = ? ORDER BY is_primary DESC, created_at ASC')
    .bind(auth.ctx.pharmacyId)
    .all();

  return NextResponse.json({ items: rows.results });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const parsed = pharmacistSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid pharmacist data.' }, { status: 400 });
  }

  const d = parsed.data;
  const db = await getDb();
  const pid = auth.ctx.pharmacyId;
  const now = new Date().toISOString();

  if (d.is_primary) {
    await db.prepare('UPDATE pharmacists SET is_primary = 0 WHERE pharmacy_id = ?').bind(pid).run();
  }

  if (d.id) {
    await db
      .prepare(
        `UPDATE pharmacists
         SET full_name = ?, photo_url = ?, registration_number = ?, registration_authority = ?,
             qualification = ?, contact_phone = ?, contact_email = ?, is_primary = ?, is_active = ?, updated_at = ?
         WHERE id = ? AND pharmacy_id = ?`
      )
      .bind(
        d.full_name,
        sanitizeHttpUrl(d.photo_url),
        d.registration_number,
        d.registration_authority,
        d.qualification,
        d.contact_phone,
        d.contact_email,
        d.is_primary ? 1 : 0,
        d.is_active ? 1 : 0,
        now,
        d.id,
        pid
      )
      .run();

    await writeAuditLog(db, {
      pharmacyId: pid,
      adminUserId: auth.ctx.user.id,
      action: 'pharmacist_updated',
      entityType: 'pharmacist',
      entityId: d.id,
      ipAddress: getClientIpFromHeaders(req.headers),
    });

    return NextResponse.json({ ok: true, id: d.id });
  }

  const id = `phm_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  await db
    .prepare(
      `INSERT INTO pharmacists (
        id, pharmacy_id, full_name, photo_url, registration_number, registration_authority,
        qualification, contact_phone, contact_email, is_primary, is_active, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      pid,
      d.full_name,
      sanitizeHttpUrl(d.photo_url),
      d.registration_number,
      d.registration_authority,
      d.qualification,
      d.contact_phone,
      d.contact_email,
      d.is_primary ? 1 : 0,
      d.is_active ? 1 : 0,
      now,
      now
    )
    .run();

  return NextResponse.json({ ok: true, id });
}

export async function DELETE(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const id = new URL(req.url).searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Pharmacist ID required.' }, { status: 400 });

  const db = await getDb();
  await db.prepare('DELETE FROM pharmacists WHERE id = ? AND pharmacy_id = ?').bind(id, auth.ctx.pharmacyId).run();
  return NextResponse.json({ ok: true });
}
