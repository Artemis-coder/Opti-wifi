'use client';

import { withPosthog } from '@/lib/analytics/posthog-loader';
import type { AnalyticsEvent } from '@/lib/analytics/events';

/** Événement envoyé depuis le navigateur (sans effet si PostHog n'est pas configuré). */
export function trackClient(event: AnalyticsEvent, properties: Record<string, string | number | boolean | null | undefined> = {}) {
  if (!process.env.NEXT_PUBLIC_POSTHOG_KEY) return;
  // Envoyé dès que PostHog est chargé (erreurs ignorées : le suivi ne casse jamais l'interface)
  withPosthog((posthog) => posthog.capture(event, { ...properties, source: 'client' }));
}
