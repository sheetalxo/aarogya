import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { requireAdminApi } from '@/lib/auth';
import { sanitizeHttpUrl } from '@/lib/types';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireAdminApi(req);
  if ('response' in auth) return auth.response;

  const url = new URL(req.url);
  const targetRaw = url.searchParams.get('url') || '';
  const target = sanitizeHttpUrl(targetRaw);
  const format = url.searchParams.get('format') || 'both';

  if (!target || !target.startsWith('http')) {
    return NextResponse.json({ error: 'Provide a valid http or https public URL.' }, { status: 400 });
  }

  try {
    const svg = await QRCode.toString(target, {
      type: 'svg',
      margin: 2,
      width: 512,
      color: { dark: '#173B30', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    });

    if (format === 'svg') {
      return new NextResponse(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Content-Disposition': 'attachment; filename="pharmacy-qr-code.svg"',
        },
      });
    }

    const pngDataUrl = await QRCode.toDataURL(target, {
      margin: 2,
      width: 1024,
      color: { dark: '#173B30', light: '#FFFFFF' },
      errorCorrectionLevel: 'M',
    });

    if (format === 'png') {
      const base64 = pngDataUrl.split(',')[1] || '';
      const bytes = Buffer.from(base64, 'base64');
      return new NextResponse(bytes, {
        status: 200,
        headers: {
          'Content-Type': 'image/png',
          'Content-Disposition': 'attachment; filename="pharmacy-qr-code.png"',
        },
      });
    }

    return NextResponse.json({ svg, pngDataUrl, target });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to generate QR code.' },
      { status: 500 }
    );
  }
}
