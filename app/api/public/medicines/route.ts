import { NextResponse } from 'next/server';
import { getDb, getDefaultPharmacyId } from '@/lib/db';
import type { Pharmacy, PublicMedicine } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = (url.searchParams.get('q') || '').trim().toLowerCase();
    const categorySlug = (url.searchParams.get('category') || '').trim();
    const availability = (url.searchParams.get('availability') || 'all').trim();
    const slug = (url.searchParams.get('pharmacy') || '').trim();
    const page = Math.max(1, Number.parseInt(url.searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(48, Math.max(6, Number.parseInt(url.searchParams.get('limit') || '12', 10) || 12));
    const offset = (page - 1) * limit;

    const db = await getDb();
    let pharmacy: Pharmacy | null = null;
    if (slug) {
      pharmacy = await db.prepare('SELECT * FROM pharmacies WHERE slug = ? LIMIT 1').bind(slug).first<Pharmacy>();
    }
    if (!pharmacy) {
      const defId = await getDefaultPharmacyId(db);
      pharmacy = await db.prepare('SELECT * FROM pharmacies WHERE id = ? LIMIT 1').bind(defId).first<Pharmacy>();
    }
    if (!pharmacy) {
      return NextResponse.json({ error: 'Pharmacy not found.' }, { status: 404 });
    }

    const whereParts: string[] = ['m.pharmacy_id = ?', 'm.is_active = 1'];
    const params: unknown[] = [pharmacy.id];

    if (q) {
      const tokens = q.split(/\s+/).filter(Boolean).slice(0, 6);
      for (const tok of tokens) {
        whereParts.push('m.search_text LIKE ?');
        params.push(`%${tok}%`);
      }
    }

    if (categorySlug && categorySlug !== 'all') {
      whereParts.push('c.slug = ?');
      params.push(categorySlug);
    }

    if (availability === 'available') {
      whereParts.push('m.is_available = 1 AND m.stock_quantity > 0');
    } else if (availability === 'out_of_stock') {
      whereParts.push('(m.is_available = 0 OR m.stock_quantity <= 0)');
    }

    const whereSql = whereParts.join(' AND ');

    const countRow = await db
      .prepare(
        `SELECT COUNT(*) AS total
         FROM medicines m
         LEFT JOIN medicine_categories c ON c.id = m.category_id
         WHERE ${whereSql}`
      )
      .bind(...params)
      .first<{ total: number }>();

    const total = countRow?.total ?? 0;

    // Never select batch_number or expiry_date for public consumers.
    const rowsRes = await db
      .prepare(
        `SELECT m.id, m.pharmacy_id, m.category_id, c.name AS category_name,
                m.name, m.brand_name, m.generic_name, m.composition, m.manufacturer,
                m.strength, m.pack_size, m.mrp_paise, m.selling_price_paise,
                m.ptr_paise, m.ptc_paise, m.stock_quantity, m.is_available,
                m.prescription_type, m.image_url, m.updated_at
         FROM medicines m
         LEFT JOIN medicine_categories c ON c.id = m.category_id
         WHERE ${whereSql}
         ORDER BY
           CASE WHEN m.is_available = 1 AND m.stock_quantity > 0 THEN 0 ELSE 1 END ASC,
           m.name ASC
         LIMIT ? OFFSET ?`
      )
      .bind(...params, limit, offset)
      .all<PublicMedicine & { ptr_paise: number | null; ptc_paise: number | null; stock_quantity: number }>();

    const items: PublicMedicine[] = rowsRes.results.map((r) => ({
      id: r.id,
      pharmacy_id: r.pharmacy_id,
      category_id: r.category_id,
      category_name: r.category_name,
      name: r.name,
      brand_name: r.brand_name,
      generic_name: r.generic_name,
      composition: r.composition,
      manufacturer: r.manufacturer,
      strength: r.strength,
      pack_size: r.pack_size,
      mrp_paise: r.mrp_paise,
      selling_price_paise: pharmacy.show_selling_price === 1 ? r.selling_price_paise : null,
      ...(pharmacy.show_ptr_ptc === 1 ? { ptr_paise: r.ptr_paise, ptc_paise: r.ptc_paise } : {}),
      ...(pharmacy.show_stock_count === 1 ? { stock_quantity: r.stock_quantity } : {}),
      is_available: r.is_available === 1 && r.stock_quantity > 0 ? 1 : 0,
      prescription_type: r.prescription_type,
      image_url: r.image_url,
      updated_at: r.updated_at,
    }));

    return NextResponse.json({
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
      flags: {
        showSellingPrice: pharmacy.show_selling_price === 1,
        showStockCount: pharmacy.show_stock_count === 1,
        showPtrPtc: pharmacy.show_ptr_ptc === 1,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to search medicines.' },
      { status: 500 }
    );
  }
}
