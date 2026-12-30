import { NextResponse } from 'next/server';
import { getPublicPharmacyData } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const slug = url.searchParams.get('slug') || undefined;
    const data = await getPublicPharmacyData(slug);
    return NextResponse.json(data);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to load pharmacy information.' },
      { status: 500 }
    );
  }
}
