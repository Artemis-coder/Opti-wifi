import { NextResponse } from 'next/server';
import { loadPublicPlans, loadSiteContent } from '@/lib/site-content';

/**
 * Lecture publique du contenu du site vitrine (aucune authentification).
 * N'expose que le contenu éditorial et les forfaits actifs : aucune donnée client.
 * Le site la relit au plus une fois par heure (cache ISR côté site), et la réponse est gardée
 * 10 min par le CDN Vercel : un robot qui interroge cette adresse ne réveille plus la base Neon.
 */
export async function GET() {
  try {
    const [{ content, updatedAt }, plans] = await Promise.all([loadSiteContent(), loadPublicPlans()]);
    const hidden = new Set(content.pricing.hidden_plan_ids);
    // Pas d'en-tête CORS : le site vitrine lit cette route côté serveur (ISR), aucun navigateur tiers n'en a besoin.
    return NextResponse.json(
      { content, updatedAt, plans: plans.filter((p) => !hidden.has(p.id)) },
      { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=3600' } },
    );
  } catch (err) {
    console.error('Public site content error:', err);
    return NextResponse.json({ error: 'Contenu indisponible' }, { status: 503 });
  }
}
