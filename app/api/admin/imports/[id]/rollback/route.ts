import { NextResponse } from 'next/server';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { buildSearchText, getDb } from '@/lib/db';

export async function POST(req: Request, context: { params: Promise<{ id: string }> }) {
  const auth = await requireAdminApi(req, ['owner', 'admin']);
  if ('response' in auth) return auth.response;

  const { id } = await context.params;
  const db = await getDb();
  const pid = auth.ctx.pharmacyId;

  const imp = await db
    .prepare('SELECT * FROM inventory_imports WHERE id = ? AND pharmacy_id = ? LIMIT 1')
    .bind(id, pid)
    .first<{ id: string; status: string; filename: string }>();

  if (!imp) return NextResponse.json({ error: 'Import record not found.' }, { status: 404 });
  if (imp.status === 'rolled_back') {
    return NextResponse.json({ error: 'This import has already been rolled back.' }, { status: 409 });
  }

  const rowsRes = await db
    .prepare(
      `SELECT medicine_id, action, previous_snapshot_json
       FROM inventory_import_rows
       WHERE import_id = ? AND pharmacy_id = ?`
    )
    .bind(id, pid)
    .all<{ medicine_id: string | null; action: string; previous_snapshot_json: string | null }>();

  const now = new Date().toISOString();
  let restored = 0;

  for (const r of rowsRes.results) {
    if (!r.medicine_id) continue;
    if (r.action === 'inserted') {
      await db
        .prepare('UPDATE medicines SET is_active = 0, is_available = 0, updated_at = ? WHERE id = ? AND pharmacy_id = ?')
        .bind(now, r.medicine_id, pid)
        .run();
      restored += 1;
    } else if (r.action === 'updated' && r.previous_snapshot_json) {
      try {
        const snap = JSON.parse(r.previous_snapshot_json) as Record<string, unknown>;
        const searchText = buildSearchText([
          String(snap.name || ''),
          String(snap.brand_name || ''),
          String(snap.generic_name || ''),
          String(snap.composition || ''),
          String(snap.manufacturer || ''),
          String(snap.strength || ''),
          String(snap.sku_code || ''),
        ]);
        await db
          .prepare(
            `UPDATE medicines
             SET category_id = ?, name = ?, brand_name = ?, generic_name = ?, composition = ?,
                 manufacturer = ?, strength = ?, pack_size = ?, mrp_paise = ?,
                 selling_price_paise = ?, ptr_paise = ?, ptc_paise = ?, stock_quantity = ?,
                 is_available = ?, is_active = ?, prescription_type = ?, sku_code = ?,
                 search_text = ?, updated_at = ?
             WHERE id = ? AND pharmacy_id = ?`
          )
          .bind(
            snap.category_id ?? null,
            String(snap.name || ''),
            String(snap.brand_name || ''),
            String(snap.generic_name || ''),
            String(snap.composition || ''),
            String(snap.manufacturer || ''),
            String(snap.strength || ''),
            String(snap.pack_size || ''),
            Number(snap.mrp_paise || 0),
            snap.selling_price_paise ?? null,
            snap.ptr_paise ?? null,
            snap.ptc_paise ?? null,
            Number(snap.stock_quantity || 0),
            Number(snap.is_available || 0),
            Number(snap.is_active || 1),
            String(snap.prescription_type || 'OTC'),
            String(snap.sku_code || ''),
            searchText,
            now,
            r.medicine_id,
            pid
          )
          .run();
        restored += 1;
      } catch {
        // skip malformed snapshot
      }
    } else if (r.action === 'deactivated' && r.previous_snapshot_json) {
      try {
        const snap = JSON.parse(r.previous_snapshot_json) as Record<string, unknown>;
        await db
          .prepare('UPDATE medicines SET is_active = ?, is_available = ?, stock_quantity = ?, updated_at = ? WHERE id = ? AND pharmacy_id = ?')
          .bind(Number(snap.is_active ?? 1), Number(snap.is_available ?? 1), Number(snap.stock_quantity ?? 0), now, r.medicine_id, pid)
          .run();
        restored += 1;
      } catch {
        // ignore
      }
    }
  }

  await db
    .prepare('UPDATE inventory_imports SET status = ?, notes = ? WHERE id = ? AND pharmacy_id = ?')
    .bind('rolled_back', `Rolled back ${restored} records on ${now}`, id, pid)
    .run();

  await db.prepare('DELETE FROM medicine_batches WHERE import_id = ? AND pharmacy_id = ?').bind(id, pid).run();

  await writeAuditLog(db, {
    pharmacyId: pid,
    adminUserId: auth.ctx.user.id,
    action: 'inventory_import_rolled_back',
    entityType: 'inventory_import',
    entityId: id,
    details: { filename: imp.filename, restored },
    ipAddress: getClientIpFromHeaders(req.headers),
  });

  return NextResponse.json({ ok: true, restored });
}
