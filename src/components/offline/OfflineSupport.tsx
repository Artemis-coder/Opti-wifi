'use client';

import { useEffect } from 'react';
import { cachedSessionUser } from '@/lib/offline/store';
import { startOfflineSession } from '@/lib/offline/replica';

const REPLICA_EVERY = 5 * 60 * 1000;
const WARMUP_KEY = 'optispace:offline-warmup';
const WARMUP_EVERY = 12 * 60 * 60 * 1000;
// Écrans gardés sur l'appareil pour être consultables hors ligne
const WARMUP_PAGES = ['/dashboard', '/pos', '/spaces', '/collections', '/collections/new', '/allocations', '/allocations/new', '/tickets', '/reports', '/users'];
const PAGES_CACHE = 'optispace-pages-v1'; // même nom que dans public/sw.js

/**
 * Garde une page (HTML) et les fichiers qu'elle charge : elle s'ouvre ensuite sans réseau.
 * Ses données viennent de la copie locale de l'espace.
 */
async function precache(path: string): Promise<void> {
  const res = await fetch(path, { credentials: 'same-origin', cache: 'no-store' });
  if (!res.ok || res.redirected) return;
  const html = await res.clone().text();
  await (await caches.open(PAGES_CACHE)).put(new URL(path, window.location.origin).href, res);
  // Les fichiers passent par le service worker, qui les garde
  const assets = new Set(html.match(/\/_next\/static\/[^"'\s)\\]+/g) || []);
  await Promise.all([...assets].map((a) => fetch(a).catch(() => undefined)));
}

/**
 * Mode hors ligne : active le service worker pour tous, garde une copie locale des données
 * de l'espace (rafraîchie régulièrement) et, une fois par session, les écrans principaux pour
 * qu'ils s'ouvrent sans réseau.
 */
export function OfflineSupport() {
  useEffect(() => {
    if (window.self !== window.top || !('serviceWorker' in navigator)) return;
    let cancelled = false;

    // Copie locale des données de l'espace : au chargement si elle date, puis régulièrement
    const syncReplica = () => {
      // Onglet caché : pas de copie (la base Neon doit pouvoir se mettre en veille) ; reprise au retour
      if (!navigator.onLine || document.visibilityState !== 'visible') return;
      // Session déjà vérifiée à l'ouverture de l'espace : pas d'appel de plus (une session
      // expirée est refusée par la copie elle-même)
      const known = cachedSessionUser<{ id: string; organization_id?: string | null }>();
      if (known?.id) {
        void startOfflineSession(known, { maxAge: REPLICA_EVERY - 5000 }).catch(() => {});
        return;
      }
      void fetch('/api/auth/session', { cache: 'no-store', credentials: 'include' })
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => {
          if (json) return startOfflineSession(json.user ?? null, { maxAge: REPLICA_EVERY - 5000 });
        })
        .catch(() => {});
    };
    const replicaTimer = setInterval(syncReplica, REPLICA_EVERY);
    // Première copie une fois l'écran chargé et le navigateur au repos (avant : 1,5 s après l'ouverture)
    let idleHandle: number | null = null;
    const firstReplica = setTimeout(() => {
      if ('requestIdleCallback' in window) idleHandle = window.requestIdleCallback(syncReplica, { timeout: 5000 });
      else syncReplica();
    }, 6000);
    window.addEventListener('online', syncReplica);

    // Service worker posé dès la page chargée : la page de secours « Oups ! » est gardée même après une visite courte
    const register = () => void navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {});
    if (document.readyState === 'complete') register();
    else window.addEventListener('load', register, { once: true });

    const warmup = async () => {
      await navigator.serviceWorker.ready;
      // Écrans gardés sur l'appareil au plus une fois toutes les 12 h (avant : à chaque ouverture de l'app)
      const last = Number(localStorage.getItem(WARMUP_KEY) || 0);
      if (!navigator.onLine || !cachedSessionUser() || Date.now() - last < WARMUP_EVERY) return;
      localStorage.setItem(WARMUP_KEY, String(Date.now()));
      for (const path of WARMUP_PAGES) {
        if (cancelled || !navigator.onLine) return;
        if (path === window.location.pathname) continue;
        await precache(path).catch(() => {});
      }
    };

    // Après l'affichage de la page, pour ne pas la ralentir
    const timer = setTimeout(() => void warmup().catch(() => {}), 10000);
    return () => {
      cancelled = true;
      window.removeEventListener('load', register);
      clearTimeout(timer);
      clearTimeout(firstReplica);
      if (idleHandle !== null && 'cancelIdleCallback' in window) window.cancelIdleCallback(idleHandle);
      clearInterval(replicaTimer);
      window.removeEventListener('online', syncReplica);
    };
  }, []);

  return null;
}
