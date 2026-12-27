import { TRY_KEY, TRY_MS } from './texts.ts';

/** Copies des pages, faites par public/sw.js et components/offline/OfflineSupport.tsx (même nom là-bas). */
export const PAGES_CACHE = 'optispace-pages-v1';

/** Accueil de l'espace où se trouve la personne. */
export const homeFor = (path: string): string => (path.startsWith('/platform') ? '/platform/dashboard' : '/dashboard');

/** Cette page est-elle gardée sur l'appareil (donc ouvrable sans réseau) ? */
export async function isKept(url: string): Promise<boolean> {
  try {
    return !!(await (await caches.open(PAGES_CACHE)).match(url));
  } catch {
    return false; // navigateur sans copies
  }
}

/** « Réessayer » vient d'être touché sur cette page (aussi écrit par la page de secours). */
export function markTry(path: string): void {
  try {
    sessionStorage.setItem(TRY_KEY, `${Date.now()} ${path}`);
  } catch {
    // stockage refusé : l'écran ne dira pas « toujours pas »
  }
}

export function justTried(path: string): boolean {
  try {
    const [at, where] = (sessionStorage.getItem(TRY_KEY) ?? '').split(' ');
    return where === path && Date.now() - Number(at) < TRY_MS;
  } catch {
    return false;
  }
}
