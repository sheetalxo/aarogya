import { NextResponse } from 'next/server';
import { getDb, getDefaultPharmacyId } from '@/lib/db';
import type { Pharmacy, PublicMedicine } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(_req: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const db = await getDb();
  const pharmacyId = await getDefaultPharmacyId(db);
  const pharmacy = await db
    .prepare('SELECT * FROM pharmacies WHERE id = ? LIMIT 1')
    .bind(pharmacyId)
    .first<Pharmacy>();

  if (!pharmacy) {
    return NextResponse.json({ error: 'Pharmacy not found.' }, { status: 404 });
  }

  const row = await db
    .prepare(
      `SELECT m.id, m.pharmacy_id, m.category_id, c.name AS category_name,
              m.name, m.brand_name, m.generic_name, m.composition, m.manufacturer,
              m.strength, m.pack_size, m.mrp_paise, m.selling_price_paise,
              m.ptr_paise, m.ptc_paise, m.stock_quantity, m.is_available,
              m.prescription_type, m.image_url, m.updated_at
       FROM medicines m
       LEFT JOIN medicine_categories c ON c.id = m.category_id
       WHERE m.id = ? AND m.pharmacy_id = ? AND m.is_active = 1
       LIMIT 1`
    )
    .bind(id, pharmacy.id)
    .first<PublicMedicine & { ptr_paise: number | null; ptc_paise: number | null; stock_quantity: number }>();

  if (!row) {
    return NextResponse.json({ error: 'Medicine not found.' }, { status: 404 });
  }

  return NextResponse.json({
    item: {
      id: row.id,
      pharmacy_id: row.pharmacy_id,
      category_id: row.category_id,
      category_name: row.category_name,
      name: row.name,
      brand_name: row.brand_name,
      generic_name: row.generic_name,
      composition: row.composition,
      manufacturer: row.manufacturer,
      strength: row.strength,
      pack_size: row.pack_size,
      mrp_paise: row.mrp_paise,
      selling_price_paise: pharmacy.show_selling_price === 1 ? row.selling_price_paise : null,
      ...(pharmacy.show_ptr_ptc === 1 ? { ptr_paise: row.ptr_paise, ptc_paise: row.ptc_paise } : {}),
      ...(pharmacy.show_stock_count === 1 ? { stock_quantity: row.stock_quantity } : {}),
      is_available: row.is_available === 1 && row.stock_quantity > 0 ? 1 : 0,
      prescription_type: row.prescription_type,
      image_url: row.image_url,
      updated_at: row.updated_at,
    },
  });
}
