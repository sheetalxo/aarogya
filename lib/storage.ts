import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getCloudflareR2 } from '@/lib/db';

const ALLOWED_IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

function detectMagicType(buf: Uint8Array): string | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return 'image/png';
  // WEBP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function getUploadsBaseDir(): string {
  const dir = path.resolve(process.cwd(), 'data', 'uploads');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

export function resolveSafeUploadPath(key: string): string | null {
  if (!/^[a-zA-Z0-9_-]+\.(jpg|png|webp)$/.test(key)) return null;
  const baseDir = getUploadsBaseDir();
  const resolved = path.resolve(baseDir, key);
  if (!resolved.startsWith(baseDir + path.sep)) return null;
  return resolved;
}

export async function storeImageUpload(
  file: File,
  pharmacyId: string,
  folder: 'logo' | 'pharmacist' | 'hero' | 'medicine'
): Promise<{ url: string; key: string; contentType: string }> {
  if (file.size === 0 || file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image must be smaller than 5 MB.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const bytes = new Uint8Array(arrayBuffer);
  const magicMime = detectMagicType(bytes);
  if (!magicMime || !ALLOWED_IMAGE_TYPES[magicMime]) {
    throw new Error('Only JPEG, PNG, and WebP images are supported.');
  }

  const ext = ALLOWED_IMAGE_TYPES[magicMime];
  const safePharm = pharmacyId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
  const key = `${safePharm}_${folder}_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}.${ext}`;

  const r2 = getCloudflareR2();
  if (r2) {
    await r2.put(key, bytes, { httpMetadata: { contentType: magicMime } });
    const publicBase = process.env.CLOUDFLARE_R2_PUBLIC_URL?.trim().replace(/\/+$/, '');
    const url = publicBase ? `${publicBase}/${key}` : `/api/uploads/${key}`;
    return { url, key, contentType: magicMime };
  }

  const destPath = resolveSafeUploadPath(key);
  if (!destPath) throw new Error('Invalid upload key.');
  fs.writeFileSync(destPath, bytes);
  return { url: `/api/uploads/${key}`, key, contentType: magicMime };
}
