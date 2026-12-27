/** Petite adresse d'OptiSpace qui répond sans rien lire en base ; le service worker n'en garde jamais la réponse. */
export const PING_URL = '/api/ping';
/**
 * Autre adresse qu'OptiSpace, pour savoir si internet marche quand OptiSpace ne répond pas : celle de l'hébergeur.
 * Rien n'est envoyé (ni cookie, ni page d'origine) et la réponse n'est pas lue.
 */
export const INTERNET_URL = 'https://vercel.com/favicon.ico';

export const PING_MS = 6_000;
export const INTERNET_MS = 4_000;

type Net = { fetch: typeof fetch; onLine: () => boolean };
const browser: Net = { fetch: (...a) => fetch(...a), onLine: () => navigator.onLine !== false };

/**
 * OptiSpace répond-il ? null : oui. « offline » ou « down » sinon.
 * navigator.onLine ne suffit pas : il dit « en ligne » sur un Wi-Fi sans internet (le cas d'une borne dont le forfait
 * est épuisé), et parfois « hors ligne » à tort. On demande donc d'abord à OptiSpace.
 */
export async function diagnose(net: Net = browser): Promise<'offline' | 'down' | null> {
  try {
    const r = await net.fetch(PING_URL, { cache: 'no-store', signal: AbortSignal.timeout(PING_MS) });
    return r.status >= 500 ? 'down' : null;
  } catch {
    if (!net.onLine()) return 'offline';
  }
  try {
    await net.fetch(INTERNET_URL, { mode: 'no-cors', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(INTERNET_MS) });
    return 'down';
  } catch {
    return 'offline';
  }
}

/** Panne de l'hébergement, et non une réponse d'OptiSpace (même règle dans public/sw.js). */
export function hostDown(r: Response): boolean {
  return r.status === 502 || r.status === 503 || r.status === 504 || (r.status >= 500 && r.headers.has('x-vercel-error'));
}

/** Morceau de page introuvable : réseau coupé, ou page ouverte avant une mise à jour. Seul un rechargement l'obtient. */
export function isMissingChunk(error: unknown): boolean {
  const e = error as { name?: unknown; message?: unknown } | null;
  return (
    e?.name === 'ChunkLoadError' ||
    (typeof e?.message === 'string' && /Loading (CSS )?chunk|Failed to load chunk|dynamically imported module|Importing a module script failed/i.test(e.message))
  );
}
