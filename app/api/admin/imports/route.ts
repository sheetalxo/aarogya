import { NextResponse } from 'next/server';
import { requireAdminApi } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { buildErrorReportCsv } from '@/lib/excel';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  const format = url.searchParams.get('format');
  const db = await getDb();
  const pid = auth.ctx.pharmacyId;

  if (id) {
    const imp = await db
      .prepare('SELECT * FROM inventory_imports WHERE id = ? AND pharmacy_id = ? LIMIT 1')
      .bind(id, pid)
      .first();
    if (!imp) return NextResponse.json({ error: 'Import record not found.' }, { status: 404 });

    const rowsRes = await db
      .prepare(
        `SELECT id, row_number, medicine_id, action, raw_name, error_message, created_at
         FROM inventory_import_rows
         WHERE import_id = ? AND pharmacy_id = ?
         ORDER BY row_number ASC`
      )
      .bind(id, pid)
      .all<{ row_number: number; raw_name: string; action: string; error_message: string }>();

    if (format === 'csv') {
      const flagged = rowsRes.results.filter((r) => r.action === 'invalid' || r.action === 'skipped');
      const csv = buildErrorReportCsv(flagged.length ? flagged : rowsRes.results);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="import-report-${id}.csv"`,
        },
      });
    }

    return NextResponse.json({ importRecord: imp, rows: rowsRes.results });
  }

  const list = await db
    .prepare(
      `SELECT i.*, u.full_name AS admin_name
       FROM inventory_imports i
       LEFT JOIN admin_users u ON u.id = i.admin_user_id
       WHERE i.pharmacy_id = ?
       ORDER BY i.created_at DESC
       LIMIT 50`
    )
    .bind(pid)
    .all();

  return NextResponse.json({ items: list.results });
}
