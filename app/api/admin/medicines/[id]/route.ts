import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { buildSearchText, getDb } from '@/lib/db';
import { sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  brand_name: z.string().trim().max(120).optional(),
  generic_name: z.string().trim().max(160).optional(),
  composition: z.string().trim().max(240).optional(),
  manufacturer: z.string().trim().max(120).optional(),
  strength: z.string().trim().max(60).optional(),
  pack_size: z.string().trim().max(80).optional(),
  category_id: z.string().trim().nullable().optional(),
  mrp_paise: z.number().int().min(0).max(100_000_000).optional(),
  selling_price_paise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  ptr_paise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  ptc_paise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  stock_quantity: z.number().int().min(0).max(1_000_000).optional(),
  is_available: z.boolean().optional(),
  is_active: z.boolean().optional(),
  prescription_type: z.enum(['OTC', 'Schedule H', 'Schedule H1', 'Schedule X', 'General']).optional(),
  image_url: z.string().trim().max(400).optional(),
  sku_code: z.string().trim().max(60).optional(),
  batch_number: z.string().trim().max(60).optional(),
  expiry_date: z.string().trim().max(20).optional(),
});

export async function GET(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const { id } = await context.params;
  const db = await getDb();
  const med = await db
    .prepare('SELECT * FROM medicines WHERE id = ? AND pharmacy_id = ? LIMIT 1')
    .bind(id, auth.ctx.pharmacyId)
    .first();

  if (!med) return NextResponse.json({ error: 'Medicine not found.' }, { status: 404 });

  const batches = await db
    .prepare('SELECT * FROM medicine_batches WHERE medicine_id = ? AND pharmacy_id = ? ORDER BY expiry_date ASC')
    .bind(id, auth.ctx.pharmacyId)
    .all();

  return NextResponse.json({ item: med, batches: batches.results });
}

export async function PATCH(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi(req, ['owner', 'admin', 'pharmacist']);
  if ('response' in auth) return auth.response;

  const { id } = await context.params;
  const db = await getDb();
  const pid = auth.ctx.pharmacyId;

  const existing = await db
    .prepare('SELECT * FROM medicines WHERE id = ? AND pharmacy_id = ? LIMIT 1')
    .bind(id, pid)
    .first<Record<string, unknown>>();

  if (!existing) return NextResponse.json({ error: 'Medicine not found.' }, { status: 404 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid update fields.' }, { status: 400 });
  }

  const d = parsed.data;
  const merged = {
    name: d.name ?? String(existing.name || ''),
    brand_name: d.brand_name ?? String(existing.brand_name || ''),
    generic_name: d.generic_name ?? String(existing.generic_name || ''),
    composition: d.composition ?? String(existing.composition || ''),
    manufacturer: d.manufacturer ?? String(existing.manufacturer || ''),
    strength: d.strength ?? String(existing.strength || ''),
    pack_size: d.pack_size ?? String(existing.pack_size || ''),
    category_id: d.category_id !== undefined ? d.category_id : (existing.category_id as string | null),
    mrp_paise: d.mrp_paise ?? Number(existing.mrp_paise || 0),
    selling_price_paise:
      d.selling_price_paise !== undefined
        ? d.selling_price_paise
        : (existing.selling_price_paise as number | null),
    ptr_paise: d.ptr_paise !== undefined ? d.ptr_paise : (existing.ptr_paise as number | null),
    ptc_paise: d.ptc_paise !== undefined ? d.ptc_paise : (existing.ptc_paise as number | null),
    stock_quantity: d.stock_quantity ?? Number(existing.stock_quantity || 0),
    is_available:
      d.is_available !== undefined
        ? d.is_available
          ? 1
          : 0
        : d.stock_quantity !== undefined
          ? d.stock_quantity > 0
            ? 1
            : 0
          : Number(existing.is_available || 0),
    is_active: d.is_active !== undefined ? (d.is_active ? 1 : 0) : Number(existing.is_active || 1),
    prescription_type: d.prescription_type ?? String(existing.prescription_type || 'OTC'),
    image_url: d.image_url !== undefined ? sanitizeHttpUrl(d.image_url) : String(existing.image_url || ''),
    sku_code: d.sku_code ?? String(existing.sku_code || ''),
  };

  if (merged.category_id) {
    const cat = await db
      .prepare('SELECT id FROM medicine_categories WHERE id = ? AND pharmacy_id = ? LIMIT 1')
      .bind(merged.category_id, pid)
      .first<{ id: string }>();
    merged.category_id = cat?.id ?? null;
  }

  const now = new Date().toISOString();
  const searchText = buildSearchText([
    merged.name,
    merged.brand_name,
    merged.generic_name,
    merged.composition,
    merged.manufacturer,
    merged.strength,
    merged.sku_code,
  ]);

  await db
    .prepare(
      `UPDATE medicines
       SET category_id = ?, name = ?, brand_name = ?, generic_name = ?, composition = ?,
           manufacturer = ?, strength = ?, pack_size = ?, mrp_paise = ?,
           selling_price_paise = ?, ptr_paise = ?, ptc_paise = ?, stock_quantity = ?,
           is_available = ?, is_active = ?, prescription_type = ?, image_url = ?,
           sku_code = ?, search_text = ?, updated_at = ?
       WHERE id = ? AND pharmacy_id = ?`
    )
    .bind(
      merged.category_id,
      merged.name,
      merged.brand_name,
      merged.generic_name,
      merged.composition,
      merged.manufacturer,
      merged.strength,
      merged.pack_size,
      merged.mrp_paise,
      merged.selling_price_paise,
      merged.ptr_paise,
      merged.ptc_paise,
      merged.stock_quantity,
      merged.is_available,
      merged.is_active,
      merged.prescription_type,
      merged.image_url,
      merged.sku_code,
      searchText,
      now,
      id,
      pid
    )
    .run();

  if (d.batch_number) {
    const existingBatch = await db
      .prepare('SELECT id FROM medicine_batches WHERE medicine_id = ? AND pharmacy_id = ? AND batch_number = ? LIMIT 1')
      .bind(id, pid, d.batch_number)
      .first<{ id: string }>();
    if (existingBatch) {
      await db
        .prepare(
          'UPDATE medicine_batches SET expiry_date = ?, quantity = ?, mrp_paise = ?, updated_at = ? WHERE id = ? AND pharmacy_id = ?'
        )
        .bind(d.expiry_date || '', merged.stock_quantity, merged.mrp_paise, now, existingBatch.id, pid)
        .run();
    } else {
      await db
        .prepare(
          `INSERT INTO medicine_batches (id, pharmacy_id, medicine_id, batch_number, expiry_date, quantity, mrp_paise, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .bind(
          `bat_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
          pid,
          id,
          d.batch_number,
          d.expiry_date || '',
          merged.stock_quantity,
          merged.mrp_paise,
          now,
          now
        )
        .run();
    }
  }

  await db
    .prepare('UPDATE pharmacies SET last_inventory_update = ?, updated_at = ? WHERE id = ?')
    .bind(now, now, pid)
    .run();

  await writeAuditLog(db, {
    pharmacyId: pid,
    adminUserId: auth.ctx.user.id,
    action: 'medicine_updated',
    entityType: 'medicine',
    entityId: id,
    details: { name: merged.name },
    ipAddress: getClientIpFromHeaders(req.headers),
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const { id } = await context.params;
  const db = await getDb();
  const pid = auth.ctx.pharmacyId;

  const res = await db
    .prepare('UPDATE medicines SET is_active = 0, is_available = 0, updated_at = ? WHERE id = ? AND pharmacy_id = ?')
    .bind(new Date().toISOString(), id, pid)
    .run();

  if (res.meta.changes === 0) {
    return NextResponse.json({ error: 'Medicine not found.' }, { status: 404 });
  }

  await writeAuditLog(db, {
    pharmacyId: pid,
    adminUserId: auth.ctx.user.id,
    action: 'medicine_deactivated',
    entityType: 'medicine',
    entityId: id,
    ipAddress: getClientIpFromHeaders(req.headers),
  });

  return NextResponse.json({ ok: true });
}
