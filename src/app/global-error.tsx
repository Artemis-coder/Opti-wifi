'use client';

import { useEffect } from 'react';
import './globals.css';
import { RouteError } from '@hors-connexion/components/route-error';

/** La mise en page racine elle-même a échoué : cet écran remplace tout, il apporte donc sa propre page et son thème. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  // Même règle que THEME_SCRIPT (layout.tsx), qui n'est plus là
  useEffect(() => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.documentElement.classList.toggle('dark', dark);
  }, []);
  return (
    <html lang="fr" className="h-full antialiased" suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <title>Oups ! · OptiSpace</title>
        <RouteError error={error} retry={retry} full />
      </body>
    </html>
  );
}
