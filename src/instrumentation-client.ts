import { schedulePosthogLoad } from '@/lib/analytics/posthog-loader';

// PostHog côté navigateur : pages vues, clics, identification (src/components/AnalyticsIdentity.tsx).
// Désactivé sans NEXT_PUBLIC_POSTHOG_KEY. Les envois passent par /ingest (next.config.ts)
// pour ne pas être bloqués par les bloqueurs de publicité.
// Chargé une fois la page prête (src/lib/analytics/posthog-loader.ts) : il ne ralentit plus l'ouverture.
schedulePosthogLoad();
