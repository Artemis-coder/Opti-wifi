// ============================================================
// OPTIWIFI - Progression du guide de démarrage, calculée côté serveur en une seule requête
// (avant : 7 lectures /api/db depuis le navigateur, relancées à chaque écran).
// Mêmes règles que /api/db : chaque compte est limité aux lignes de son organisation.
// ============================================================
import { query } from '@/lib/neon/db';
import type { SessionContext } from '@/lib/tenant';

export interface OnboardingCounts {
  spaces: number;
  pos: number;
  tickets: number;
  allocations: number;
  collections: number;
  collectors: number;
}

export interface OnboardingSnapshot {
  createdAt: string | null;
  counts: OnboardingCounts;
}

/** Le guide ne concerne que l'administrateur d'un espace client actif (comme useOnboarding). */
export function onboardingEligible(ctx: Pick<SessionContext, 'role' | 'organizationId' | 'readOnly' | 'isPlatformAdmin'>): boolean {
  return !ctx.isPlatformAdmin && ctx.role === 'administrateur' && !!ctx.organizationId && !ctx.readOnly;
}

export async function getOnboardingSnapshot(organizationId: string): Promise<OnboardingSnapshot | null> {
  const res = await query(
    `SELECT o.created_at,
            (SELECT COUNT(*) FROM wifi_spaces WHERE organization_id = o.id) AS spaces,
            (SELECT COUNT(*) FROM points_of_sale WHERE organization_id = o.id) AS pos,
            (SELECT COUNT(*) FROM ticket_types WHERE organization_id = o.id) AS tickets,
            (SELECT COUNT(*) FROM ticket_allocations WHERE organization_id = o.id) AS allocations,
            (SELECT COUNT(*) FROM collections WHERE organization_id = o.id) AS collections,
            (SELECT COUNT(*) FROM profiles WHERE organization_id = o.id AND role = 'collecteur') AS collectors
       FROM organizations o
      WHERE o.id = $1`,
    [organizationId],
  );
  const row = res.rows[0];
  if (!row) return null;
  return {
    createdAt: row.created_at ? new Date(row.created_at).toISOString() : null,
    counts: {
      spaces: Number(row.spaces || 0),
      pos: Number(row.pos || 0),
      tickets: Number(row.tickets || 0),
      allocations: Number(row.allocations || 0),
      collections: Number(row.collections || 0),
      collectors: Number(row.collectors || 0),
    },
  };
}
