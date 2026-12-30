import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { buildSearchText, getDb } from '@/lib/db';
import { sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

const medicineInputSchema = z.object({
  name: z.string().trim().min(1, 'Medicine name is required').max(160),
  brand_name: z.string().trim().max(120).optional().default(''),
  generic_name: z.string().trim().max(160).optional().default(''),
  composition: z.string().trim().max(240).optional().default(''),
  manufacturer: z.string().trim().max(120).optional().default(''),
  strength: z.string().trim().max(60).optional().default(''),
  pack_size: z.string().trim().max(80).optional().default(''),
  category_id: z.string().trim().nullable().optional(),
  mrp_paise: z.number().int().min(0).max(100_000_000),
  selling_price_paise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  ptr_paise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  ptc_paise: z.number().int().min(0).max(100_000_000).nullable().optional(),
  stock_quantity: z.number().int().min(0).max(1_000_000),
  is_available: z.boolean().optional(),
  is_active: z.boolean().optional().default(true),
  prescription_type: z.enum(['OTC', 'Schedule H', 'Schedule H1', 'Schedule X', 'General']).default('OTC'),
  image_url: z.string().trim().max(400).optional().default(''),
  sku_code: z.string().trim().max(60).optional().default(''),
  batch_number: z.string().trim().max(60).optional().default(''),
  expiry_date: z.string().trim().max(20).optional().default(''),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const url = new URL(req.url);
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  const categoryId = (url.searchParams.get('category_id') || '').trim();
  const status = (url.searchParams.get('status') || 'all').trim();
  const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(10, Number.parseInt(url.searchParams.get('limit') || '20', 10) || 20));
  const offset = (page - 1) * limit;

  const db = await getDb();
  const pid = auth.ctx.pharmacyId;
  const pharm = await db.prepare('SELECT low_stock_threshold FROM pharmacies WHERE id = ?').bind(pid).first<{ low_stock_threshold: number }>();
  const threshold = pharm?.low_stock_threshold ?? 10;

  const whereParts: string[] = ['m.pharmacy_id = ?'];
  const params: unknown[] = [pid];

  if (q) {
    whereParts.push('m.search_text LIKE ?');
    params.push(`%${q}%`);
  }
  if (categoryId && categoryId !== 'all') {
    whereParts.push('m.category_id = ?');
    params.push(categoryId);
  }
  if (status === 'available') {
    whereParts.push('m.is_active = 1 AND m.is_available = 1 AND m.stock_quantity > 0');
  } else if (status === 'low_stock') {
    whereParts.push('m.is_active = 1 AND m.stock_quantity > 0 AND m.stock_quantity <= ?');
    params.push(threshold);
  } else if (status === 'out_of_stock') {
    whereParts.push('m.is_active = 1 AND (m.is_available = 0 OR m.stock_quantity <= 0)');
  } else if (status === 'inactive') {
    whereParts.push('m.is_active = 0');
  }

  const whereSql = whereParts.join(' AND ');

  const totalRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM medicines m WHERE ${whereSql}`)
    .bind(...params)
    .first<{ total: number }>();

  const rows = await db
    .prepare(
      `SELECT m.*, c.name AS category_name,
              (SELECT COUNT(*) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.pharmacy_id = m.pharmacy_id) AS batch_count,
              (SELECT MIN(b.expiry_date) FROM medicine_batches b WHERE b.medicine_id = m.id AND b.pharmacy_id = m.pharmacy_id AND b.expiry_date != '') AS nearest_expiry
       FROM medicines m
       LEFT JOIN medicine_categories c ON c.id = m.category_id
       WHERE ${whereSql}
       ORDER BY m.updated_at DESC, m.name ASC
       LIMIT ? OFFSET ?`
    )
    .bind(...params, limit, offset)
    .all();

  return NextResponse.json({
    items: rows.results,
    pagination: {
      page,
      limit,
      total: totalRow?.total ?? 0,
      totalPages: Math.max(1, Math.ceil((totalRow?.total ?? 0) / limit)),
    },
    lowStockThreshold: threshold,
  });
}

export async function POST(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin', 'pharmacist']);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = medicineInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid medicine data.' }, { status: 400 });
  }

  const d = parsed.data;
  const db = await getDb();
  const pid = auth.ctx.pharmacyId;
  const id = `med_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  const now = new Date().toISOString();
  const isAvailable = d.is_available !== undefined ? (d.is_available ? 1 : 0) : d.stock_quantity > 0 ? 1 : 0;

  let safeCategoryId: string | null = null;
  if (d.category_id) {
    const cat = await db
      .prepare('SELECT id FROM medicine_categories WHERE id = ? AND pharmacy_id = ? LIMIT 1')
      .bind(d.category_id, pid)
      .first<{ id: string }>();
    safeCategoryId = cat?.id ?? null;
  }

  const searchText = buildSearchText([
    d.name,
    d.brand_name,
    d.generic_name,
    d.composition,
    d.manufacturer,
    d.strength,
    d.sku_code,
  ]);

  await db
    .prepare(
      `INSERT INTO medicines (
        id, pharmacy_id, category_id, name, brand_name, generic_name, composition,
        manufacturer, strength, pack_size, mrp_paise, selling_price_paise,
        ptr_paise, ptc_paise, stock_quantity, is_available, is_active,
        prescription_type, image_url, sku_code, search_text, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      pid,
      safeCategoryId,
      d.name,
      d.brand_name,
      d.generic_name,
      d.composition,
      d.manufacturer,
      d.strength,
      d.pack_size,
      d.mrp_paise,
      d.selling_price_paise ?? null,
      d.ptr_paise ?? null,
      d.ptc_paise ?? null,
      d.stock_quantity,
      isAvailable,
      d.is_active ? 1 : 0,
      d.prescription_type,
      sanitizeHttpUrl(d.image_url),
      d.sku_code,
      searchText,
      now,
      now
    )
    .run();

  if (d.batch_number || d.expiry_date) {
    await db
      .prepare(
        `INSERT INTO medicine_batches (
          id, pharmacy_id, medicine_id, batch_number, expiry_date, quantity,
          mrp_paise, selling_price_paise, ptr_paise, ptc_paise, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .bind(
        `bat_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
        pid,
        id,
        d.batch_number,
        d.expiry_date,
        d.stock_quantity,
        d.mrp_paise,
        d.selling_price_paise ?? null,
        d.ptr_paise ?? null,
        d.ptc_paise ?? null,
        now,
        now
      )
      .run();
  }

  await db
    .prepare('UPDATE pharmacies SET last_inventory_update = ?, updated_at = ? WHERE id = ?')
    .bind(now, now, pid)
    .run();

  await writeAuditLog(db, {
    pharmacyId: pid,
    adminUserId: auth.ctx.user.id,
    action: 'medicine_created',
    entityType: 'medicine',
    entityId: id,
    details: { name: d.name },
    ipAddress: getClientIpFromHeaders(req.headers),
  });

  return NextResponse.json({ ok: true, id });
}
