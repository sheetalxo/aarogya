import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { isSampleValue, type InventoryImport, type Pharmacist, type Pharmacy } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const db = await getDb();
  const pid = auth.ctx.pharmacyId;

  const pharmacy = await db.prepare('SELECT * FROM pharmacies WHERE id = ? LIMIT 1').bind(pid).first<Pharmacy>();
  if (!pharmacy) {
    return NextResponse.json({ error: 'Pharmacy not found.' }, { status: 404 });
  }

  const threshold = pharmacy.low_stock_threshold ?? 10;

  const counts = await db
    .prepare(
      `SELECT
         COUNT(*) AS total_medicines,
         SUM(CASE WHEN is_active = 1 AND is_available = 1 AND stock_quantity > 0 THEN 1 ELSE 0 END) AS available_medicines,
         SUM(CASE WHEN is_active = 1 AND (is_available = 0 OR stock_quantity <= 0) THEN 1 ELSE 0 END) AS out_of_stock_medicines,
         SUM(CASE WHEN is_active = 1 AND stock_quantity > 0 AND stock_quantity <= ? THEN 1 ELSE 0 END) AS low_stock_medicines,
         SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS inactive_medicines
       FROM medicines
       WHERE pharmacy_id = ?`
    )
    .bind(threshold, pid)
    .first<{
      total_medicines: number;
      available_medicines: number | null;
      out_of_stock_medicines: number | null;
      low_stock_medicines: number | null;
      inactive_medicines: number | null;
    }>();

  const lastImport = await db
    .prepare(
      `SELECT id, filename, import_mode, status, total_rows, inserted_count, updated_count, invalid_count, created_at
       FROM inventory_imports
       WHERE pharmacy_id = ?
       ORDER BY created_at DESC
       LIMIT 1`
    )
    .bind(pid)
    .first<InventoryImport>();

  const lowStockItems = await db
    .prepare(
      `SELECT id, name, strength, manufacturer, stock_quantity, is_available, mrp_paise
       FROM medicines
       WHERE pharmacy_id = ? AND is_active = 1 AND stock_quantity <= ?
       ORDER BY stock_quantity ASC, name ASC
       LIMIT 8`
    )
    .bind(pid, threshold)
    .all();

  const pharmacist = await db
    .prepare('SELECT * FROM pharmacists WHERE pharmacy_id = ? AND is_active = 1 ORDER BY is_primary DESC LIMIT 1')
    .bind(pid)
    .first<Pharmacist>();

  const recentAudit = await db
    .prepare(
      `SELECT a.id, a.action, a.entity_type, a.created_at, u.full_name AS actor_name
       FROM audit_logs a
       LEFT JOIN admin_users u ON u.id = a.admin_user_id
       WHERE a.pharmacy_id = ?
       ORDER BY a.created_at DESC
       LIMIT 6`
    )
    .bind(pid)
    .all();

  // Compute transparent profile completion checklist
  const checks = [
    { label: 'Store name configured', done: Boolean(pharmacy.name.trim()) },
    { label: 'Drug licence number (non-sample)', done: !isSampleValue(pharmacy.drug_licence_number) },
    { label: 'Licence holder name', done: !isSampleValue(pharmacy.licence_holder_name) },
    { label: 'Licensed premises address & pincode', done: !isSampleValue(pharmacy.address_line1) && pharmacy.pincode.length === 6 },
    { label: 'Contact phone number', done: !isSampleValue(pharmacy.phone) },
    { label: 'Registered pharmacist details', done: Boolean(pharmacist && !isSampleValue(pharmacist.full_name) && !isSampleValue(pharmacist.registration_number)) },
    { label: 'Pharmacist portrait photo', done: Boolean(pharmacist && pharmacist.photo_url) },
    { label: 'Public website URL for QR', done: Boolean(pharmacy.public_url) },
  ];
  const completedCount = checks.filter((c) => c.done).length;
  const completionPercent = Math.round((completedCount / checks.length) * 100);

  return NextResponse.json({
    metrics: {
      totalMedicines: counts?.total_medicines ?? 0,
      availableMedicines: counts?.available_medicines ?? 0,
      outOfStockMedicines: counts?.out_of_stock_medicines ?? 0,
      lowStockMedicines: counts?.low_stock_medicines ?? 0,
      inactiveMedicines: counts?.inactive_medicines ?? 0,
      lowStockThreshold: threshold,
      lastInventoryUpdate: pharmacy.last_inventory_update,
    },
    lastImport: lastImport ?? null,
    lowStockItems: lowStockItems.results,
    recentAudit: recentAudit.results,
    profileCompletion: {
      completed: completedCount,
      total: checks.length,
      percent: completionPercent,
      checks,
    },
    isDemo: pharmacy.is_demo === 1,
    pharmacyName: pharmacy.name,
  });
}
