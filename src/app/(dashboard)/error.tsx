'use client';

import { RouteError } from '@hors-connexion/components/route-error';

/** Page de l'espace client qui n'a pas pu s'ouvrir : le menu reste utilisable. */
export default function DashboardError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} />;
}
