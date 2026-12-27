'use client';

import { RouteError } from '@hors-connexion/components/route-error';

/** Page qui n'a pas pu s'ouvrir, hors des espaces connectés (connexion, mot de passe, Mini Apps Telegram). */
export default function RootError({ error, retry }: { error: unknown; retry: () => void }) {
  return <RouteError error={error} retry={retry} full />;
}
