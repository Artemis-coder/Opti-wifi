import { type NextRequest, NextResponse } from 'next/server';
import { AUTH_COOKIE_NAME, clearAuthCookie, getUserFromToken } from '@/lib/neon/auth';
import { query } from '@/lib/neon/db';
import { BLOCKED_ORGANIZATION_STATUSES } from '@/lib/tenant';
import { getOnboardingSnapshot, onboardingEligible } from '@/lib/onboarding-server';

// Ouverture de l'espace en un seul appel : session, profil (avec son organisation), état de la
// licence et progression du guide de démarrage. Avant : session, profil puis session à nouveau,
// en série, et 7 lectures pour le guide. Mêmes données que /api/auth/session et /api/db.
export const dynamic = 'force-dynamic';

const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: NextRequest) {
  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value ?? null;
  if (!token) return NextResponse.json({ user: null }, { headers: NO_STORE });

  const user = await getUserFromToken(token);
  if (!user) {
    // Compte suspendu, supprimé ou banni, ou session révoquée : cookie effacé (comme /api/auth/session)
    const response = NextResponse.json({ user: null }, { headers: NO_STORE });
    clearAuthCookie(response);
    return response;
  }
  // Même règle que getSessionContext, sans relire le compte
  const blocked = BLOCKED_ORGANIZATION_STATUSES.includes(user.organization_status || '');
  const guide = onboardingEligible({
    role: user.role,
    organizationId: user.organization_id || null,
    readOnly: blocked || user.licence_expired === true,
    isPlatformAdmin: user.is_platform_admin === true,
  });

  const [profileRes, onboarding] = await Promise.all([
    query(
      `SELECT p.*,
              CASE WHEN o.id IS NULL THEN NULL
                   ELSE json_build_object('id', o.id, 'name', o.name, 'status', o.status) END AS organization
         FROM profiles p
         LEFT JOIN organizations o ON o.id = p.organization_id
        WHERE p.id = $1`,
      [user.id],
    ),
    guide && user.organization_id
      ? getOnboardingSnapshot(user.organization_id).catch(() => null)
      : Promise.resolve(null),
  ]);

  // Mêmes champs que /api/auth/session : jamais de hash ni de métadonnées internes
  const safeUser = {
    id: user.id,
    email: user.email,
    nom: user.nom,
    role: user.role,
    telephone: user.telephone,
    organization_id: user.organization_id,
    organization_status: user.organization_status ?? null,
    licence_expired: user.licence_expired === true,
    email_confirmed: user.email_confirmed,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };

  return NextResponse.json(
    { user: safeUser, profile: profileRes.rows[0] ?? null, onboarding },
    { headers: NO_STORE },
  );
}
