import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

const pharmacyPatchSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  tagline: z.string().trim().max(200).optional(),
  description: z.string().trim().max(800).optional(),
  logo_url: z.string().trim().max(400).optional(),
  pharmacy_type: z.enum(['retail', 'hospital', 'clinic']).optional(),
  drug_licence_number: z.string().trim().max(120).optional(),
  licence_type: z.string().trim().max(120).optional(),
  licence_holder_name: z.string().trim().max(140).optional(),
  licence_holder_photo_url: z.string().trim().max(400).optional(),
  gst_number: z.string().trim().max(40).optional(),
  address_line1: z.string().trim().max(200).optional(),
  address_line2: z.string().trim().max(200).optional(),
  city: z.string().trim().max(80).optional(),
  district: z.string().trim().max(80).optional(),
  state: z.string().trim().max(80).optional(),
  pincode: z.string().trim().max(12).optional(),
  phone: z.string().trim().max(40).optional(),
  email: z.string().trim().max(140).optional(),
  opening_hours: z.string().trim().max(200).optional(),
  google_maps_url: z.string().trim().max(400).optional(),
  public_url: z.string().trim().max(400).optional(),
  show_selling_price: z.boolean().optional(),
  show_stock_count: z.boolean().optional(),
  show_ptr_ptc: z.boolean().optional(),
  low_stock_threshold: z.number().int().min(1).max(1000).optional(),
  is_demo: z.boolean().optional(),
});

export async function GET(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const db = await getDb();
  const pharmacy = await db
    .prepare('SELECT * FROM pharmacies WHERE id = ? LIMIT 1')
    .bind(auth.ctx.pharmacyId)
    .first();

  return NextResponse.json({ pharmacy });
}

export async function PATCH(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const parsed = pharmacyPatchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid pharmacy details.' }, { status: 400 });
  }

  const db = await getDb();
  const pid = auth.ctx.pharmacyId;
  const existing = await db.prepare('SELECT * FROM pharmacies WHERE id = ? LIMIT 1').bind(pid).first<Record<string, unknown>>();
  if (!existing) return NextResponse.json({ error: 'Pharmacy not found.' }, { status: 404 });

  const d = parsed.data;
  const now = new Date().toISOString();

  await db
    .prepare(
      `UPDATE pharmacies
       SET name = ?, tagline = ?, description = ?, logo_url = ?, pharmacy_type = ?,
           drug_licence_number = ?, licence_type = ?, licence_holder_name = ?, licence_holder_photo_url = ?, gst_number = ?,
           address_line1 = ?, address_line2 = ?, city = ?, district = ?, state = ?, pincode = ?,
           phone = ?, email = ?, opening_hours = ?, google_maps_url = ?, public_url = ?,
           show_selling_price = ?, show_stock_count = ?, show_ptr_ptc = ?,
           low_stock_threshold = ?, is_demo = ?, updated_at = ?
       WHERE id = ?`
    )
    .bind(
      d.name ?? String(existing.name || ''),
      d.tagline ?? String(existing.tagline || ''),
      d.description ?? String(existing.description || ''),
      d.logo_url !== undefined ? sanitizeHttpUrl(d.logo_url) : String(existing.logo_url || ''),
      d.pharmacy_type ?? String(existing.pharmacy_type || 'retail'),
      d.drug_licence_number ?? String(existing.drug_licence_number || ''),
      d.licence_type ?? String(existing.licence_type || ''),
      d.licence_holder_name ?? String(existing.licence_holder_name || ''),
      d.licence_holder_photo_url !== undefined
        ? sanitizeHttpUrl(d.licence_holder_photo_url)
        : String(existing.licence_holder_photo_url || ''),
      d.gst_number ?? String(existing.gst_number || ''),
      d.address_line1 ?? String(existing.address_line1 || ''),
      d.address_line2 ?? String(existing.address_line2 || ''),
      d.city ?? String(existing.city || ''),
      d.district ?? String(existing.district || ''),
      d.state ?? String(existing.state || 'Uttar Pradesh'),
      d.pincode ?? String(existing.pincode || ''),
      d.phone ?? String(existing.phone || ''),
      d.email ?? String(existing.email || ''),
      d.opening_hours ?? String(existing.opening_hours || ''),
      d.google_maps_url !== undefined ? sanitizeHttpUrl(d.google_maps_url) : String(existing.google_maps_url || ''),
      d.public_url !== undefined ? sanitizeHttpUrl(d.public_url) : String(existing.public_url || ''),
      d.show_selling_price !== undefined ? (d.show_selling_price ? 1 : 0) : Number(existing.show_selling_price ?? 1),
      d.show_stock_count !== undefined ? (d.show_stock_count ? 1 : 0) : Number(existing.show_stock_count ?? 0),
      d.show_ptr_ptc !== undefined ? (d.show_ptr_ptc ? 1 : 0) : Number(existing.show_ptr_ptc ?? 0),
      d.low_stock_threshold ?? Number(existing.low_stock_threshold ?? 10),
      d.is_demo !== undefined ? (d.is_demo ? 1 : 0) : Number(existing.is_demo ?? 1),
      now,
      pid
    )
    .run();

  await writeAuditLog(db, {
    pharmacyId: pid,
    adminUserId: auth.ctx.user.id,
    action: 'pharmacy_profile_updated',
    entityType: 'pharmacy',
    entityId: pid,
    ipAddress: getClientIpFromHeaders(req.headers),
  });

  const updated = await db.prepare('SELECT * FROM pharmacies WHERE id = ? LIMIT 1').bind(pid).first();
  return NextResponse.json({ ok: true, pharmacy: updated });
}
