/*
 * Dessins des écrans de secours, aux couleurs d'OptiSpace. En texte et non en fichier : ils doivent s'afficher sans rien
 * demander au réseau. Mêmes dessins dans la page de secours et dans l'application.
 *
 * Le personnage du logo à côté d'une borne Wi-Fi. Sans connexion : la borne n'émet plus, il la regarde. OptiSpace
 * injoignable : la borne émet bien, c'est lui qui dort.
 * Les couleurs --oups-* changent en mode sombre (page.ts et components/outage-art.tsx) ; valeurs claires par défaut.
 */

const BACK = `<ellipse cx="120" cy="96" rx="108" ry="68" fill="var(--oups-fond,#e0f2e7)"/><ellipse cx="124" cy="152" rx="88" ry="5.5" fill="var(--oups-ombre,#c2e5cf)"/>`;

const BODY = `<path d="M34 151C34 95 53 54 88 54s54 41 54 97a2 2 0 0 1-2 2H36a2 2 0 0 1-2-2Z" fill="var(--oups-corps,#fff)" stroke="var(--oups-trait,#9ed6b4)" stroke-width="3"/>`;

const FRIEND = (face: string, turn = '') => `<g${turn}><path d="M70 54c-3-3-2-9 1-12 2-13 9-21 18-21s16 8 18 21c3 3 4 9 1 12-3 4-35 4-38 0Z" fill="#84c865"/>${face}</g>`;

const GLASSES = (eyes: string) => `<path d="M43 84l-5-5M133 84l5-5" stroke="#3f9e63" stroke-width="6" stroke-linecap="round"/><path d="M82 87c4-3 8-3 12 0" stroke="#3f9e63" stroke-width="6"/><rect x="42" y="76" width="40" height="31" rx="14" fill="#235437" stroke="#3f9e63" stroke-width="6"/><rect x="94" y="76" width="40" height="31" rx="14" fill="#235437" stroke="#3f9e63" stroke-width="6"/>${eyes}`;

const BOX = (lights: string) => `<path d="M172 128V98M212 128V98" stroke="var(--oups-borne,#2b6b45)" stroke-width="5" stroke-linecap="round"/><rect x="158" y="124" width="68" height="28" rx="9" fill="var(--oups-borne,#2b6b45)"/>${lights}`;

const WAVES = (color: string) => `<g fill="none" stroke="${color}" stroke-width="5" stroke-linecap="round"><path d="M171 78a30 30 0 0 1 42 0"/><path d="M180 88a17.500 17.500 0 0 1 24 0"/></g><circle cx="192" cy="99" r="4.500" fill="${color}"/>`;

const OFFLINE =
  BACK +
  BODY +
  FRIEND('<circle cx="87" cy="38" r="2" fill="#0f261a"/><circle cx="100" cy="37" r="2" fill="#0f261a"/><path d="M91 46c2-2 5-2 7 0" fill="none" stroke="#0f261a" stroke-width="2" stroke-linecap="round"/>') +
  GLASSES('<circle cx="68" cy="92" r="5" fill="#fff"/><circle cx="120" cy="92" r="5" fill="#fff"/>') +
  '<path d="M82 123c4-4 9-4 13 0" fill="none" stroke="#2b6b45" stroke-width="3.500" stroke-linecap="round"/>' +
  BOX('<circle cx="172" cy="138" r="3" fill="#e5484d"/><path d="M184 138h28" stroke="#235437" stroke-width="4" stroke-linecap="round"/>') +
  WAVES('var(--oups-eteint,#7ba78c)') +
  '<circle cx="213" cy="75" r="12" fill="#e5484d" stroke="var(--oups-fond,#e0f2e7)" stroke-width="3"/><path d="M208.500 70.500l9 9M217.500 70.500l-9 9" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>';

const DOWN =
  BACK +
  BODY +
  FRIEND('<path d="M80 38c2 2 4 2 6 0M92 38c2 2 4 2 6 0" fill="none" stroke="#0f261a" stroke-width="2" stroke-linecap="round"/>') +
  GLASSES('<path d="M54 91c4 5 12 5 16 0M106 91c4 5 12 5 16 0" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>') +
  '<ellipse cx="88" cy="122" rx="4" ry="4.500" fill="#2b6b45"/>' +
  BOX('<circle cx="172" cy="138" r="3" fill="#84c865"/><circle cx="183" cy="138" r="3" fill="#84c865"/><path d="M195 138h18" stroke="#235437" stroke-width="4" stroke-linecap="round"/>') +
  WAVES('#3f9e63') +
  '<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M122 46h11l-11 12h11" stroke="var(--oups-encre,#1b3f2b)" stroke-width="4"/><path d="M139 27h9l-9 10h9" stroke="#3f9e63" stroke-width="3.500"/><path d="M154 12h7l-7 8h7" stroke="#84c865" stroke-width="3"/></g>';

/** Cause pas encore connue : réveillé, borne muette, sans croix. Le dessin ne dit rien que le texte ne dise. */
const LOOKING =
  BACK +
  BODY +
  FRIEND('<circle cx="83" cy="38" r="2" fill="#0f261a"/><circle cx="95" cy="38" r="2" fill="#0f261a"/>') +
  GLASSES('<circle cx="65" cy="92" r="5" fill="#fff"/><circle cx="117" cy="92" r="5" fill="#fff"/>') +
  '<path d="M83 121h10" stroke="#2b6b45" stroke-width="3.500" stroke-linecap="round"/>' +
  BOX('<path d="M172 138h40" stroke="#235437" stroke-width="4" stroke-linecap="round"/>') +
  WAVES('var(--oups-eteint,#7ba78c)');

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 168" fill="none" aria-hidden="true">${body}</svg>`;

export type OutageArt = 'offline' | 'down' | 'looking';

export const ART: Record<OutageArt, string> = { offline: svg(OFFLINE), down: svg(DOWN), looking: svg(LOOKING) };

/** Couleurs du dessin en mode sombre. */
export const ART_DARK = '--oups-fond:#15251c;--oups-ombre:#0e1a13;--oups-corps:#eef6f1;--oups-trait:#4d8c67;--oups-eteint:#5d7f6b;--oups-borne:#3f9e63;--oups-encre:#c2e5cf';
