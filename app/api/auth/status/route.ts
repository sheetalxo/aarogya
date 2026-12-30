import { NextResponse } from 'next/server';
import { getAuthBootstrapState, getSessionContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  const bootstrap = await getAuthBootstrapState();
  const session = await getSessionContext();

  return NextResponse.json({
    authenticated: Boolean(session),
    user: session?.user ?? null,
    needsSetup: bootstrap.needsSetup,
    hasEnvPasscode: bootstrap.hasEnvPasscode,
    pharmacyName: bootstrap.pharmacyName,
  });
}
