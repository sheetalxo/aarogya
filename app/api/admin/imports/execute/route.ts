import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { buildSearchText, getDb } from '@/lib/db';
import { buildNormalizedRows, type MappedField } from '@/lib/excel';
import { slugify } from '@/lib/types';

export const dynamic = 'force-dynamic';

const MAX_IMPORT_ROWS = 5000;

const executeSchema = z.object({
  filename: z.string().trim().min(1).max(180),
  fileSizeBytes: z.number().int().min(0).max(20 * 1024 * 1024).default(0),
  importMode: z.enum(['update', 'full_sync']),
  confirmFullSync: z.boolean().optional().default(false),
  columnMapping: z.record(z.string(), z.string()),
  rows: z.array(z.record(z.string(), z.unknown())).min(1, 'No rows to import').max(MAX_IMPORT_ROWS, 'Maximum 5,000 rows per import.'),
});

export async function POST(req: Request) {
  const auth = await requireAdminApi(req, ['owner', 'admin', 'pharmacist']);
  if ('response' in auth) return auth.response;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid import payload.' }, { status: 400 });
  }

  const parsed = executeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid import request.' }, { status: 400 });
  }

  const { filename, fileSizeBytes, importMode, confirmFullSync, columnMapping, rows } = parsed.data;
  if (importMode === 'full_sync' && !confirmFullSync) {
    return NextResponse.json({ error: 'Please confirm Full Stock Synchronization before proceeding.' }, { status: 400 });
  }

  const mapping = columnMapping as Record<string, MappedField>;
  if (!Object.values(mapping).includes('name')) {
    return NextResponse.json({ error: 'Please map at least one column to Medicine Name.' }, { status: 400 });
  }

  const normalized = buildNormalizedRows(rows, mapping);
  const db = await getDb();
  const pid = auth.ctx.pharmacyId;
  const now = new Date().toISOString();
  const importId = `imp_${crypto.randomUUID().replace(/-/g, '').slice(0, 14)}`;

  // Load existing categories & medicines for tenant-isolated matching
  const catsRes = await db
    .prepare('SELECT id, name, slug FROM medicine_categories WHERE pharmacy_id = ?')
    .bind(pid)
    .all<{ id: string; name: string; slug: string }>();
  const catBySlug = new Map<string, string>();
  for (const c of catsRes.results) {
    catBySlug.set(c.slug, c.id);
    catBySlug.set(c.name.toLowerCase(), c.id);
  }

  const existingRes = await db
    .prepare('SELECT * FROM medicines WHERE pharmacy_id = ?')
    .bind(pid)
    .all<Record<string, unknown>>();

  const bySku = new Map<string, Record<string, unknown>>();
  const byNameStrengthMfr = new Map<string, Record<string, unknown>>();
  const byName = new Map<string, Record<string, unknown>>();

  for (const m of existingRes.results) {
    const sku = String(m.sku_code || '').trim().toLowerCase();
    const n = String(m.name || '').trim().toLowerCase();
    const s = String(m.strength || '').trim().toLowerCase();
    const mfr = String(m.manufacturer || '').trim().toLowerCase();
    if (sku) bySku.set(sku, m);
    byNameStrengthMfr.set(`${n}|${s}|${mfr}`, m);
    if (!byName.has(n)) byName.set(n, m);
  }

  await db
    .prepare(
      `INSERT INTO inventory_imports (
        id, pharmacy_id, admin_user_id, filename, file_size_bytes, import_mode, status,
        total_rows, column_mapping_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'completed', ?, ?, ?)`
    )
    .bind(importId, pid, auth.ctx.user.id, filename, fileSizeBytes, importMode, normalized.length, JSON.stringify(mapping), now)
    .run();

  let insertedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let invalidCount = 0;
  let deactivatedCount = 0;
  const touchedMedicineIds = new Set<string>();
  const errorRows: Array<{ row_number: number; raw_name: string; action: string; error_message: string }> = [];

  for (const row of normalized) {
    if (!row.isValid) {
      invalidCount += 1;
      const errMsg = row.errors.join('; ');
      errorRows.push({ row_number: row.rowNumber, raw_name: row.name, action: 'invalid', error_message: errMsg });
      await db
        .prepare(
          `INSERT INTO inventory_import_rows (id, import_id, pharmacy_id, row_number, action, raw_name, error_message, created_at)
           VALUES (?, ?, ?, ?, 'invalid', ?, ?, ?)`
        )
        .bind(`impr_${crypto.randomUUID().slice(0, 12)}`, importId, pid, row.rowNumber, row.name, errMsg, now)
        .run();
      continue;
    }

    if (row.isDuplicate) {
      skippedCount += 1;
      errorRows.push({ row_number: row.rowNumber, raw_name: row.name, action: 'skipped', error_message: 'Duplicate row in spreadsheet' });
      await db
        .prepare(
          `INSERT INTO inventory_import_rows (id, import_id, pharmacy_id, row_number, action, raw_name, error_message, created_at)
           VALUES (?, ?, ?, ?, 'skipped', ?, 'Duplicate row in spreadsheet', ?)`
        )
        .bind(`impr_${crypto.randomUUID().slice(0, 12)}`, importId, pid, row.rowNumber, row.name, now)
        .run();
      continue;
    }

    // Resolve category (create only if non-empty & missing)
    let categoryId: string | null = null;
    if (row.category) {
      const keySlug = slugify(row.category);
      const found = catBySlug.get(keySlug) || catBySlug.get(row.category.toLowerCase());
      if (found) {
        categoryId = found;
      } else {
        const newCatId = `cat_${crypto.randomUUID().replace(/-/g, '').slice(0, 10)}`;
        await db
          .prepare(
            `INSERT INTO medicine_categories (id, pharmacy_id, name, slug, description, sort_order, is_active, created_at, updated_at)
             VALUES (?, ?, ?, ?, '', 50, 1, ?, ?)`
          )
          .bind(newCatId, pid, row.category.slice(0, 80), keySlug, now, now)
          .run();
        catBySlug.set(keySlug, newCatId);
        catBySlug.set(row.category.toLowerCase(), newCatId);
        categoryId = newCatId;
      }
    }

    const match =
      (row.sku_code ? bySku.get(row.sku_code.toLowerCase()) : undefined) ||
      byNameStrengthMfr.get(`${row.name.toLowerCase()}|${row.strength.toLowerCase()}|${row.manufacturer.toLowerCase()}`) ||
      byName.get(row.name.toLowerCase());

    if (match) {
      const medId = String(match.id);
      touchedMedicineIds.add(medId);
      const snapshot = JSON.stringify({
        name: match.name,
        brand_name: match.brand_name,
        generic_name: match.generic_name,
        composition: match.composition,
        manufacturer: match.manufacturer,
        strength: match.strength,
        pack_size: match.pack_size,
        category_id: match.category_id,
        mrp_paise: match.mrp_paise,
        selling_price_paise: match.selling_price_paise,
        ptr_paise: match.ptr_paise,
        ptc_paise: match.ptc_paise,
        stock_quantity: match.stock_quantity,
        is_available: match.is_available,
        is_active: match.is_active,
        prescription_type: match.prescription_type,
        sku_code: match.sku_code,
      });

      const nextName = row.name || String(match.name);
      const nextBrand = row.brand_name || String(match.brand_name || '');
      const nextGeneric = row.generic_name || String(match.generic_name || '');
      const nextComp = row.composition || String(match.composition || '');
      const nextMfr = row.manufacturer || String(match.manufacturer || '');
      const nextStrength = row.strength || String(match.strength || '');
      const nextPack = row.pack_size || String(match.pack_size || '');
      const nextSku = row.sku_code || String(match.sku_code || '');
      const nextCat = categoryId ?? (match.category_id as string | null);
      const nextMrp = row.mrp_paise > 0 ? row.mrp_paise : Number(match.mrp_paise || 0);
      const nextSell = row.selling_price_paise !== null ? row.selling_price_paise : (match.selling_price_paise as number | null);
      const nextPtr = row.ptr_paise !== null ? row.ptr_paise : (match.ptr_paise as number | null);
      const nextPtc = row.ptc_paise !== null ? row.ptc_paise : (match.ptc_paise as number | null);
      const nextQty = row.stock_quantity;
      const nextAvail = nextQty > 0 ? 1 : 0;
      const searchText = buildSearchText([nextName, nextBrand, nextGeneric, nextComp, nextMfr, nextStrength, nextSku]);

      await db
        .prepare(
          `UPDATE medicines
           SET category_id = ?, name = ?, brand_name = ?, generic_name = ?, composition = ?,
               manufacturer = ?, strength = ?, pack_size = ?, mrp_paise = ?,
               selling_price_paise = ?, ptr_paise = ?, ptc_paise = ?,
               stock_quantity = ?, is_available = ?, is_active = 1,
               prescription_type = ?, sku_code = ?, search_text = ?, updated_at = ?
           WHERE id = ? AND pharmacy_id = ?`
        )
        .bind(
          nextCat,
          nextName,
          nextBrand,
          nextGeneric,
          nextComp,
          nextMfr,
          nextStrength,
          nextPack,
          nextMrp,
          nextSell,
          nextPtr,
          nextPtc,
          nextQty,
          nextAvail,
          row.prescription_type,
          nextSku,
          searchText,
          now,
          medId,
          pid
        )
        .run();

      if (row.batch_number || row.expiry_date) {
        await db
          .prepare(
            `INSERT INTO medicine_batches (
              id, pharmacy_id, medicine_id, batch_number, expiry_date, quantity,
              mrp_paise, selling_price_paise, ptr_paise, ptc_paise, import_id, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            `bat_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
            pid,
            medId,
            row.batch_number,
            row.expiry_date,
            nextQty,
            nextMrp,
            nextSell,
            nextPtr,
            nextPtc,
            importId,
            now,
            now
          )
          .run();
      }

      await db
        .prepare(
          `INSERT INTO inventory_import_rows (id, import_id, pharmacy_id, row_number, medicine_id, action, raw_name, previous_snapshot_json, created_at)
           VALUES (?, ?, ?, ?, ?, 'updated', ?, ?, ?)`
        )
        .bind(`impr_${crypto.randomUUID().slice(0, 12)}`, importId, pid, row.rowNumber, medId, row.name, snapshot, now)
        .run();

      updatedCount += 1;
    } else {
      const medId = `med_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
      touchedMedicineIds.add(medId);
      const searchText = buildSearchText([
        row.name,
        row.brand_name,
        row.generic_name,
        row.composition,
        row.manufacturer,
        row.strength,
        row.sku_code,
      ]);

      await db
        .prepare(
          `INSERT INTO medicines (
            id, pharmacy_id, category_id, name, brand_name, generic_name, composition,
            manufacturer, strength, pack_size, mrp_paise, selling_price_paise,
            ptr_paise, ptc_paise, stock_quantity, is_available, is_active,
            prescription_type, image_url, sku_code, search_text, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, '', ?, ?, ?, ?)`
        )
        .bind(
          medId,
          pid,
          categoryId,
          row.name,
          row.brand_name,
          row.generic_name,
          row.composition,
          row.manufacturer,
          row.strength,
          row.pack_size,
          row.mrp_paise,
          row.selling_price_paise,
          row.ptr_paise,
          row.ptc_paise,
          row.stock_quantity,
          row.stock_quantity > 0 ? 1 : 0,
          row.prescription_type,
          row.sku_code,
          searchText,
          now,
          now
        )
        .run();

      if (row.batch_number || row.expiry_date) {
        await db
          .prepare(
            `INSERT INTO medicine_batches (
              id, pharmacy_id, medicine_id, batch_number, expiry_date, quantity,
              mrp_paise, selling_price_paise, ptr_paise, ptc_paise, import_id, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
          )
          .bind(
            `bat_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
            pid,
            medId,
            row.batch_number,
            row.expiry_date,
            row.stock_quantity,
            row.mrp_paise,
            row.selling_price_paise,
            row.ptr_paise,
            row.ptc_paise,
            importId,
            now,
            now
          )
          .run();
      }

      await db
        .prepare(
          `INSERT INTO inventory_import_rows (id, import_id, pharmacy_id, row_number, medicine_id, action, raw_name, created_at)
           VALUES (?, ?, ?, ?, ?, 'inserted', ?, ?)`
        )
        .bind(`impr_${crypto.randomUUID().slice(0, 12)}`, importId, pid, row.rowNumber, medId, row.name, now)
        .run();

      insertedCount += 1;
    }
  }

  // Full Stock Synchronization: mark missing existing active medicines as inactive/out of stock (never delete!)
  if (importMode === 'full_sync') {
    for (const m of existingRes.results) {
      const medId = String(m.id);
      if (touchedMedicineIds.has(medId)) continue;
      if (Number(m.is_active) === 0 && Number(m.is_available) === 0) continue;

      const snapshot = JSON.stringify({
        is_active: m.is_active,
        is_available: m.is_available,
        stock_quantity: m.stock_quantity,
      });

      await db
        .prepare('UPDATE medicines SET is_active = 0, is_available = 0, updated_at = ? WHERE id = ? AND pharmacy_id = ?')
        .bind(now, medId, pid)
        .run();

      await db
        .prepare(
          `INSERT INTO inventory_import_rows (id, import_id, pharmacy_id, row_number, medicine_id, action, raw_name, previous_snapshot_json, created_at)
           VALUES (?, ?, ?, 0, ?, 'deactivated', ?, ?, ?)`
        )
        .bind(`impr_${crypto.randomUUID().slice(0, 12)}`, importId, pid, medId, String(m.name || ''), snapshot, now)
        .run();

      deactivatedCount += 1;
    }
  }

  await db
    .prepare(
      `UPDATE inventory_imports
       SET inserted_count = ?, updated_count = ?, skipped_count = ?, invalid_count = ?, deactivated_count = ?
       WHERE id = ? AND pharmacy_id = ?`
    )
    .bind(insertedCount, updatedCount, skippedCount, invalidCount, deactivatedCount, importId, pid)
    .run();

  await db
    .prepare('UPDATE pharmacies SET last_inventory_update = ?, updated_at = ? WHERE id = ?')
    .bind(now, now, pid)
    .run();

  await writeAuditLog(db, {
    pharmacyId: pid,
    adminUserId: auth.ctx.user.id,
    action: 'inventory_import_executed',
    entityType: 'inventory_import',
    entityId: importId,
    details: { filename, importMode, insertedCount, updatedCount, skippedCount, invalidCount, deactivatedCount },
    ipAddress: getClientIpFromHeaders(req.headers),
  });

  return NextResponse.json({
    ok: true,
    importId,
    summary: {
      totalRows: normalized.length,
      insertedCount,
      updatedCount,
      skippedCount,
      invalidCount,
      deactivatedCount,
    },
    errorRows,
  });
}
