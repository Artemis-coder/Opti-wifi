'use client';

import { analyticsEnvironment } from '@/lib/analytics/events';

// ============================================================
// OPTIWIFI - Chargement différé de PostHog dans le navigateur.
// posthog-js n'est plus dans le JavaScript du premier chargement : il est téléchargé une fois
// la page prête (navigateur au repos). Les appels faits avant (identify, capture, reset…) sont
// mis en file d'attente et rejoués dans l'ordre juste après l'initialisation.
// Désactivé sans NEXT_PUBLIC_POSTHOG_KEY : rien n'est téléchargé.
// ============================================================

type PostHogClient = (typeof import('posthog-js'))['default'];
type PostHogCall = (posthog: PostHogClient) => void;

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;

let instance: PostHogClient | null = null;
let loading: Promise<PostHogClient | null> | null = null;
const queue: PostHogCall[] = [];

function run(call: PostHogCall, posthog: PostHogClient) {
  try {
    call(posthog);
  } catch {
    // le suivi ne doit jamais casser l'interface
  }
}

/** Télécharge et initialise PostHog (une seule fois), puis rejoue les appels en attente. */
export function loadPosthog(): Promise<PostHogClient | null> {
  if (!key || typeof window === 'undefined') return Promise.resolve(null);
  if (loading) return loading;
  loading = import('posthog-js')
    .then(({ default: posthog }) => {
      try {
        // Envois par /ingest (next.config.ts) pour ne pas être bloqués par les bloqueurs de publicité
        posthog.init(key, {
          api_host: '/ingest',
          ui_host: process.env.NEXT_PUBLIC_POSTHOG_UI_HOST || 'https://us.posthog.com',
          defaults: '2026-08-30',
          person_profiles: 'identified_only',
          // Les écrans contiennent des montants et des données clients : rien n'est enregistré en clair
          session_recording: { maskAllInputs: true, maskTextSelector: '*' },
        });
        posthog.register({ app: 'outil', environment: analyticsEnvironment() });
      } catch (err) {
        console.error('PostHog init error:', err);
      }
      instance = posthog;
      for (const call of queue.splice(0)) run(call, posthog);
      return posthog;
    })
    .catch(() => {
      // Module introuvable (réseau coupé) : on réessaiera au prochain appel
      loading = null;
      return null;
    });
  return loading;
}

/** Lance le chargement quand le navigateur est au repos (repli : après 2 s). */
export function schedulePosthogLoad() {
  if (!key || typeof window === 'undefined') return;
  const start = () => {
    void loadPosthog();
  };
  const idle = () => {
    if ('requestIdleCallback' in window) window.requestIdleCallback(start, { timeout: 5000 });
    else setTimeout(start, 2000);
  };
  if (document.readyState === 'complete') idle();
  else window.addEventListener('load', idle, { once: true });
}

/** Exécute un appel PostHog tout de suite s'il est chargé, sinon dès qu'il le sera. */
export function withPosthog(call: PostHogCall) {
  if (!key || typeof window === 'undefined') return;
  if (instance) {
    run(call, instance);
    return;
  }
  queue.push(call);
}
