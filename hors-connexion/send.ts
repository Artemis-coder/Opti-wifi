import { diagnose, hostDown } from './diagnose.ts';
import { sendFailure } from './texts.ts';

/**
 * fetch() pour l'envoi d'un formulaire : une coupure ou une panne devient une phrase claire, au lieu de « Failed to fetch »
 * ou d'une réponse illisible. Rien n'est renvoyé tout seul : la personne décide, sa saisie est encore à l'écran.
 */
export async function send(url: string, init: RequestInit): Promise<Response> {
  let r: Response;
  try {
    r = await fetch(url, init);
  } catch (err) {
    if (!(err instanceof TypeError)) throw err;
    throw new Error(sendFailure((await diagnose()) ?? 'down'));
  }
  if (hostDown(r)) throw new Error(sendFailure('down'));
  return r;
}
