import { NextResponse } from 'next/server';
import { getClientIpFromHeaders, requireAdminApi, writeAuditLog } from '@/lib/auth';
import { getDb } from '@/lib/db';
import { storeImageUpload } from '@/lib/storage';

export async function POST(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return NextResponse.json({ error: 'Invalid upload form data.' }, { status: 400 });
  }

  const file = formData.get('file');
  const folderRaw = String(formData.get('folder') || 'pharmacist');
  const allowedFolders = ['logo', 'pharmacist', 'hero', 'medicine'] as const;
  const folder = allowedFolders.includes(folderRaw as (typeof allowedFolders)[number])
    ? (folderRaw as (typeof allowedFolders)[number])
    : 'pharmacist';

  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
  }

  try {
    const stored = await storeImageUpload(file, auth.ctx.pharmacyId, folder);
    const db = await getDb();
    await writeAuditLog(db, {
      pharmacyId: auth.ctx.pharmacyId,
      adminUserId: auth.ctx.user.id,
      action: 'asset_uploaded',
      entityType: folder,
      entityId: stored.key,
      details: { contentType: stored.contentType, size: file.size },
      ipAddress: getClientIpFromHeaders(req.headers),
    });
    return NextResponse.json({ ok: true, url: stored.url, key: stored.key });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Upload failed.' },
      { status: 400 }
    );
  }
}
