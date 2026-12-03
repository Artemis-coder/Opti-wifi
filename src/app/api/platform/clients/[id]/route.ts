import { CLIENT_STATUS_SQL, LATEST_SUBSCRIPTION_JOIN, OFFER_END_SQL, OFFER_STATUS_SQL } from '@/lib/platform-client-status';
import { createServerClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { TicketAllocation, CollectionItem, Collection } from "@/types/database";
import { query } from '@/lib/neon/db';
import { hasUsedTrialPlan } from '@/lib/trial-plan';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const cookieStore = await cookies();
  const supabase = createServerClient(undefined, undefined, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: Record<string, unknown> }[]) {
        cookiesToSet.forEach(({ name, value, options }) =>
          cookieStore.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Non authentifié' }, { status: 401 });
  }

  const { data: platformUser } = await supabase
    .from('platform_users')
    .select('role, is_active')
    .eq('auth_user_id', user.id)
    .single();

  if (!platformUser || !platformUser.is_active) {
    return NextResponse.json({ error: 'Accès refusé' }, { status: 403 });
  }

  const [orgRes, subRes, historyRes, paymentsRes, usersRes, posRes] = await Promise.all([
    supabase.from('organizations').select('*').eq('id', id).single(),
    supabase
      .from('subscriptions')
      .select('*, plan:subscription_plans(*)')
      .eq('organization_id', id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('subscriptions')
      .select('*, plan:subscription_plans(name,price,currency)')
      .eq('organization_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('payments')
      .select('*')
      .eq('organization_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('profiles')
      .select('id, nom, email, role, created_at, updated_at')
      .eq('organization_id', id)
      .order('created_at', { ascending: false }),
    supabase
      .from('points_of_sale')
      .select('id, nom, statut, created_at')
      .eq('organization_id', id)
      .order('created_at', { ascending: false }),
  ]);

  if (orgRes.error || !orgRes.data) {
    return NextResponse.json({ error: 'Organisation introuvable' }, { status: 404 });
  }

  const org = orgRes.data;

  const userCountResult = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('organization_id', id);

  const posCountResult = await supabase
    .from('points_of_sale')
    .select('*', { count: 'exact', head: true })
    .eq('organization_id', id);

  const allocationCountResult = await supabase
    .from('ticket_allocations')
    .select('quantite', { count: 'exact' })
    .eq('organization_id', id);

  const ticketsSoldResult = await supabase
    .from('collection_items')
    .select('quantite_vendue', { count: 'exact' })
    .eq('organization_id', id);

  const collectionsResult = await supabase
    .from('collections')
    .select('montant_collecte', { count: 'exact' })
    .eq('organization_id', id);

  let totalAllocated = 0;
  let ticketsSold = 0;
  let revenue = 0;
  let collectionCount = 0;

  if (allocationCountResult.data) {
    totalAllocated = allocationCountResult.data.reduce((acc: number, curr: TicketAllocation) => acc + (Number(curr.quantite) || 0), 0);
  }

  if (ticketsSoldResult.data) {
    ticketsSold = ticketsSoldResult.data.reduce(
        (acc: number, curr: CollectionItem) => acc + (Number(curr.quantite_vendue) || 0),
      0
    );
  }

  if (collectionsResult.data) {
    collectionCount = collectionsResult.data.length;
    revenue = collectionsResult.data.reduce(
        (acc: number, curr: Collection) => acc + Number(curr.montant_collecte || 0),
      0
    );
  }

  const lastActivityResult = await supabase
    .from('collections')
    .select('created_at', { count: 'exact', head: true })
    .eq('organization_id', id)
    .order('created_at', { ascending: false })
    .maybeSingle();

  const enrichedOrg = {
    ...org,
    user_count: userCountResult.count || 0,
    pos_count: posCountResult.count || 0,
    ticket_allocated: totalAllocated,
    tickets_sold: ticketsSold,
    revenue: revenue,
    collection_count: collectionCount,
    last_activity: lastActivityResult.data?.created_at || null,
  };

  // Période d'essai proposée quand aucun forfait n'est actif : forfait d'essai et sa durée
  const [trialPlanRes, trialUsed] = await Promise.all([
    query(
      `SELECT id, name, trial_days FROM subscription_plans
        WHERE status = 'active' AND COALESCE(trial_days, 0) > 0
        ORDER BY price ASC, trial_days DESC LIMIT 1`
    ),
    hasUsedTrialPlan(id),
  ]);
  const trialPlan = trialPlanRes.rows[0];

  // Situation du client pour la relance WhatsApp (mêmes règles que la liste des clients)
  const relanceRes = await query(
    `SELECT ${CLIENT_STATUS_SQL} AS client_status, ${OFFER_STATUS_SQL} AS offer_status, ${OFFER_END_SQL} AS offer_end_date,
            COALESCE(p.name, 'Aucun') AS plan_name,
            (SELECT COUNT(*) FROM wifi_spaces x WHERE x.organization_id = o.id)::int AS spaces,
            (SELECT COUNT(*) FROM points_of_sale x WHERE x.organization_id = o.id)::int AS pos,
            (SELECT COUNT(*) FROM ticket_types x WHERE x.organization_id = o.id)::int AS ticket_types,
            (SELECT COUNT(*) FROM ticket_allocations x WHERE x.organization_id = o.id)::int AS allocations,
            (SELECT COUNT(*) FROM collections x WHERE COALESCE(x.organization_id, x.organisation_id) = o.id)::int AS collections
       FROM organizations o
       ${LATEST_SUBSCRIPTION_JOIN}
       LEFT JOIN subscription_plans p ON p.id = s.plan_id
      WHERE o.id = $1`,
    [id]
  );
  const r = relanceRes.rows[0];

  return NextResponse.json({
    data: {
      relance: r
        ? {
            client_status: r.client_status,
            offer_status: r.offer_status,
            offer_end_date: r.offer_end_date,
            plan_name: r.plan_name,
            setup: { spaces: r.spaces, pos: r.pos, ticket_types: r.ticket_types, allocations: r.allocations, collections: r.collections },
          }
        : null,
      trial_offer: trialPlan
        ? { plan_id: trialPlan.id, plan_name: trialPlan.name, days: Number(trialPlan.trial_days), used: trialUsed }
        : null,
      organization: enrichedOrg,
      subscription: subRes.data || null,
      subscriptions_history: historyRes.data || [],
      payments: paymentsRes.data || [],
      users: usersRes.data || [],
      pos: posRes.data || [],
    },
  });
}
