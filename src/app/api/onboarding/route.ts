import { type NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME } from '@/lib/neon/auth';
import { getSessionContext } from '@/lib/tenant';
import { getOnboardingSnapshot, onboardingEligible } from '@/lib/onboarding-server';

// Progression du guide de démarrage en un seul appel (données de l'organisation du compte).
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const ctx = await getSessionContext(request.cookies.get(AUTH_COOKIE_NAME)?.value ?? null);
  if (!ctx) return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  if (!onboardingEligible(ctx) || !ctx.organizationId) {
    return NextResponse.json({ onboarding: null }, { headers: { 'Cache-Control': 'no-store' } });
  }
  try {
    const onboarding = await getOnboardingSnapshot(ctx.organizationId);
    return NextResponse.json({ onboarding }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (err) {
    console.error('Onboarding error:', err);
    return NextResponse.json({ error: 'Erreur base de données' }, { status: 500 });
  }
}
