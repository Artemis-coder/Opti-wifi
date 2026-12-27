import type { OutageArt } from './art.ts';

/**
 * Ce qui empêche d'ouvrir une page :
 * - offline : cet appareil n'a pas internet, le conseil est de vérifier son réseau ;
 * - down : internet marche, c'est OptiSpace qui ne répond pas ;
 * - page : OptiSpace répond, seule cette page échoue.
 */
export type Outage = 'offline' | 'down' | 'page';

export const OUTAGE: Record<Outage, { art: OutageArt; title: string; text: string; again: string }> = {
  offline: {
    art: 'offline',
    title: 'Pas de connexion internet',
    text: 'Vérifiez votre Wi‑Fi ou vos données mobiles, puis réessayez.',
    again: 'Toujours pas de connexion.',
  },
  down: {
    art: 'down',
    title: 'OptiSpace ne répond pas',
    text: 'Votre connexion fonctionne\u00a0: le problème vient d’OptiSpace. Réessayez dans un instant.',
    again: 'OptiSpace ne répond toujours pas.',
  },
  page: {
    art: 'down',
    title: 'Cette page ne s’ouvre pas',
    text: 'Le problème vient d’OptiSpace, pas de votre connexion. Réessayez dans un instant.',
    again: 'La page ne s’ouvre toujours pas. Réessayez dans quelques minutes.',
  },
};

/** Le temps de savoir d'où vient le problème : ne pas accuser à tort la connexion, ni OptiSpace. */
export const LOOKING = { title: 'Cette page ne s’ouvre pas', text: 'Nous cherchons d’où vient le problème…' };

export const OOPS = 'Oups\u00a0!';
export const RETRY = 'Réessayer';
export const RETRYING = 'Nouvel essai…';
/** Seulement si le tableau de bord est gardé sur l'appareil : il s'ouvre sans réseau. */
export const HOME = 'Revenir au tableau de bord';

/** Dernier « Réessayer » touché : l'écran peut être remplacé par le même, il doit alors dire que rien n'a changé. */
export const TRY_KEY = 'optispace:oups-essai';
export const TRY_MS = 20_000;

/** Message d'un formulaire dont l'envoi n'a pas abouti ; la saisie reste à l'écran. */
export const sendFailure = (outage: 'offline' | 'down'): string =>
  outage === 'offline'
    ? 'Pas de connexion internet. Vérifiez votre Wi‑Fi ou vos données mobiles, puis réessayez.'
    : 'OptiSpace ne répond pas. Réessayez dans un instant.';
