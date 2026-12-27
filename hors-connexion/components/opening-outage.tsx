'use client';

import { reload } from '../reload';
import { sessionChecked } from '../session';
import { OutagePanel } from './outage-panel';

/**
 * L'espace ne peut pas s'ouvrir : session impossible à vérifier et rien à montrer sur l'appareil. Remplace l'ancien renvoi
 * à la page de connexion, qui faisait croire à une déconnexion.
 */
export function OpeningOutage() {
  return <OutagePanel first={null} otherwise="down" check={sessionChecked} onReady={reload} full home={false} />;
}
