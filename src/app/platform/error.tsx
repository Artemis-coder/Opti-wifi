'use client';

import { RouteError } from '@hors-connexion/components/route-error';

/** Page du back-office qui n'a pas pu s'ouvrir : le menu reste utilisable. */
export default function PlatformError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} />;
}
