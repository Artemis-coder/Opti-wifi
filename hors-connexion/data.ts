/**
 * Données sans lesquelles une page n'a rien à montrer. Quand l'une d'elles manque (pas de réseau et pas de copie sur
 * l'appareil, ou OptiSpace n'a pas pu la lire), components/data-guard.tsx affiche « Oups ! » à la place de zéros ou d'une liste vide.
 *
 * Deux sources préviennent :
 * - public/sw.js pour les adresses /api, sans copie ou sur une erreur 500 (message MISSING_MESSAGE, avec l'adresse) ;
 * - src/lib/neon/query-builder.ts pour les tables (événement MISSING_EVENT, « db:table »), sans copie.
 * Une donnée secondaire (cloche, badge du forfait, encart) ne figure pas ici : la page reste affichée.
 */
export const MISSING_MESSAGE = 'optispace:data-missing';
export const MISSING_EVENT = 'optispace:data-missing';

const NEEDS: [page: RegExp, data: RegExp][] = [
  // Espace client (administrateur, collecteur, point de vente)
  [/^\/dashboard$/, /^\/api\/(dashboard|collector\/dashboard|pos-account\/dashboard)$/],
  [/^\/commissions$/, /^\/api\/pos-account\/commissions$/],
  [/^\/change-requests$/, /^\/api\/change-requests$/],
  [/^\/support(\/|$)/, /^\/api\/support(\/|$)/],
  [/^\/subscription\/invoices\//, /^\/api\/invoices\//],
  [/^\/subscription\/paiements\//, /^\/api\/subscription\/payments\//],
  [/^\/subscription$/, /^db:subscriptions$/],
  [/^\/pos(\/|$)/, /^db:points_of_sale$/],
  [/^\/spaces(\/|$)/, /^db:wifi_spaces$/],
  [/^\/tickets$/, /^db:ticket_types$/],
  [/^\/reports$/, /^db:collections$/],
  [/^\/(users|settings)$/, /^db:profiles$/],
  [/^\/collections\/new$/, /^db:points_of_sale$/],
  [/^\/collections(\/(?!new$)|$)/, /^(db:collections$|\/api\/collections\/)/],
  [/^\/allocations\/(new|exchange)$/, /^db:points_of_sale$/],
  [/^\/allocations(\/(?!new$|exchange$)|$)/, /^(db:ticket_allocations$|\/api\/allocations\/)/],
  // Super admin
  [/^\/platform\/registrations$/, /^\/api\/platform\/clients$/],
  [/^\/platform\/notifications$/, /^\/api\/platform\/(subscriptions|clients|audit-logs)$/],
  [/^\/platform\/system$/, /^\/api\/platform\/system-health$/],
  [/^\/platform\/site$/, /^\/api\/platform\/site-content$/],
  [/^\/platform\/invoices\//, /^\/api\/invoices\//],
];
/** Pages du super admin dont les données portent le même nom que la page. */
const SAME_NAME = /^\/platform\/(dashboard|clients|plans|users|audit-logs|support|settings|deletion-requests|reports|license-requests|subscriptions|payments|payment-methods|invoices)(\/|$)/;

export function isNeeded(page: string, data: string): boolean {
  if (NEEDS.some(([p, d]) => p.test(page) && d.test(data))) return true;
  const own = SAME_NAME.exec(page);
  return !!own && (data === `/api/platform/${own[1]}` || data.startsWith(`/api/platform/${own[1]}/`));
}
