import fs from 'node:fs';
import { NextResponse } from 'next/server';
import { getCloudflareR2 } from '@/lib/db';
import { resolveSafeUploadPath } from '@/lib/storage';

export const dynamic = 'force-dynamic';

const MIME_BY_EXT: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export async function GET(_req: Request, context: { params: Promise<{ key: string }> }) {
  const { key } = await context.params;
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(key)) {
    return NextResponse.json({ error: 'Invalid file key.' }, { status: 400 });
  }

  const ext = key.split('.').pop() || 'jpg';
  const fallbackMime = MIME_BY_EXT[ext] || 'application/octet-stream';

  const r2 = getCloudflareR2();
  if (r2) {
    const obj = await r2.get(key);
    if (!obj) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
    const data = await obj.arrayBuffer();
    return new NextResponse(data, {
      status: 200,
      headers: {
        'Content-Type': obj.httpMetadata?.contentType || fallbackMime,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  const filePath = resolveSafeUploadPath(key);
  if (!filePath || !fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  }
  const buffer = fs.readFileSync(filePath);
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      'Content-Type': fallbackMime,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
