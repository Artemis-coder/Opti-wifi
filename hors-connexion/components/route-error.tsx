'use client';

import { isMissingChunk } from '../diagnose';
import { reload } from '../reload';
import type { Outage } from '../texts';
import { OutagePanel } from './outage-panel';

/** Ce qu'on sait sans rien demander. Un « digest » vient du serveur : OptiSpace a répondu, la connexion marche. */
function firstGuess(error: unknown): Outage | null {
  if ((error as { digest?: unknown } | null)?.digest) return 'page';
  return typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : null;
}

/** Écran « Oups ! » des fichiers error.tsx. `full` : tout l'écran (sinon, la place du contenu, menu gardé). */
export function RouteError({ error, retry, full }: { error: unknown; retry: () => void; full?: boolean }) {
  return <OutagePanel first={firstGuess(error)} full={full} onReady={() => (isMissingChunk(error) ? reload() : retry())} />;
}
