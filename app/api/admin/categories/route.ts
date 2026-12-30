import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { slugify } from '@/lib/types';

export const dynamic = 'force-dynamic';

const createSchema = z.object({
  name: z.string().trim().min(1).max(80),
  description: z.string().trim().max(240).optional().default(''),
  sort_order: z.number().int().min(0).max(999).optional().default(10),
});

const patchSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1).max(80).optional(),
  description: z.string().trim().max(240).optional(),
  sort_order: z.number().int().min(0).max(999).optional(),
  is_active: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const db = await getDb();
  const rows = await db
    .prepare(
      `SELECT c.*,
              COUNT(CASE WHEN m.is_active = 1 THEN 1 END) AS medicine_count
       FROM medicine_categories c
       LEFT JOIN medicines m ON m.category_id = c.id AND m.pharmacy_id = c.pharmacy_id
       WHERE c.pharmacy_id = ?
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`
    )
    .bind(auth.ctx.pharmacyId)
    .all();

  return NextResponse.json({ items: rows.results });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const parsed = createSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid category.' }, { status: 400 });
  }

  const db = await getDb();
  const pid = auth.ctx.pharmacyId;
  const slug = slugify(parsed.data.name);
  const exists = await db
    .prepare('SELECT id FROM medicine_categories WHERE pharmacy_id = ? AND slug = ? LIMIT 1')
    .bind(pid, slug)
    .first();
  if (exists) {
    return NextResponse.json({ error: 'A category with that name already exists.' }, { status: 409 });
  }

  const id = `cat_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT INTO medicine_categories (id, pharmacy_id, name, slug, description, sort_order, is_active, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`
    )
    .bind(id, pid, parsed.data.name, slug, parsed.data.description, parsed.data.sort_order, now, now)
    .run();

  await writeAuditLog(db, {
    pharmacyId: pid,
    adminUserId: auth.ctx.user.id,
    action: 'category_created',
    entityType: 'category',
    entityId: id,
    details: { name: parsed.data.name },
    ipAddress: getClientIpFromHeaders(req.headers),
  });

  return NextResponse.json({ ok: true, id });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid category update.' }, { status: 400 });
  }

  const db = await getDb();
  const pid = auth.ctx.pharmacyId;
  const existing = await db
    .prepare('SELECT * FROM medicine_categories WHERE id = ? AND pharmacy_id = ? LIMIT 1')
    .bind(parsed.data.id, pid)
    .first<{ id: string; name: string; slug: string; description: string; sort_order: number; is_active: number }>();

  if (!existing) return NextResponse.json({ error: 'Category not found.' }, { status: 404 });

  const name = parsed.data.name ?? existing.name;
  const slug = parsed.data.name ? slugify(parsed.data.name) : existing.slug;
  await db
    .prepare(
      `UPDATE medicine_categories
       SET name = ?, slug = ?, description = ?, sort_order = ?, is_active = ?, updated_at = ?
       WHERE id = ? AND pharmacy_id = ?`
    )
    .bind(
      name,
      slug,
      parsed.data.description ?? existing.description,
      parsed.data.sort_order ?? existing.sort_order,
      parsed.data.is_active !== undefined ? (parsed.data.is_active ? 1 : 0) : existing.is_active,
      new Date().toISOString(),
      existing.id,
      pid
    )
    .run();

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const url = new URL(req.url);
  const id = url.searchParams.get('id') || '';
  if (!id) return NextResponse.json({ error: 'Category ID required.' }, { status: 400 });

  const db = await getDb();
  await db
    .prepare('UPDATE medicines SET category_id = NULL WHERE category_id = ? AND pharmacy_id = ?')
    .bind(id, auth.ctx.pharmacyId)
    .run();
  await db
    .prepare('DELETE FROM medicine_categories WHERE id = ? AND pharmacy_id = ?')
    .bind(id, auth.ctx.pharmacyId)
    .run();

  return NextResponse.json({ ok: true });
}
