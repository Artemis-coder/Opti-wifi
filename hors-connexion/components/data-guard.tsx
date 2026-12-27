'use client';

import { Fragment, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { isNeeded, MISSING_EVENT, MISSING_MESSAGE } from '../data';
import { diagnose } from '../diagnose';
import { homeFor } from '../kept';
import type { Outage } from '../texts';
import { OutagePanel } from './outage-panel';

/** Une coupure d'un instant : la page est relancée d'elle-même, une fois au plus dans ce délai. */
const BLIP_MS = 15_000;

/**
 * Autour du contenu des pages, menu exclu. Montre « Oups ! » quand les données de la page ne peuvent pas être chargées
 * et qu'aucune copie n'existe sur l'appareil. Tant qu'une copie existe, rien ne change : la page reste affichée.
 */
export function DataGuard({ children }: { children: React.ReactNode }) {
  const path = usePathname() ?? '/';
  const [missing, setMissing] = useState<{ path: string; outage: Outage } | null>(null);
  const [run, setRun] = useState(0);
  // La personne a touché la page depuis son ouverture (ex. : autre période) : revenir au tableau de bord gardé a un sens
  const [touched, setTouched] = useState(false);
  const relaunched = useRef(0);
  // Autre page : le problème de la précédente est oublié, elle aura sa chance au retour
  const [seen, setSeen] = useState(path);
  if (seen !== path) {
    setSeen(path);
    setMissing(null);
    setTouched(false);
  }
  const here = useRef(path);
  useEffect(() => {
    here.current = path;
  }, [path]);

  useEffect(() => {
    let looking = false;
    const lost = async (data: string) => {
      const page = here.current;
      if (looking || !isNeeded(page, data)) return;
      looking = true;
      const d = await diagnose();
      looking = false;
      if (here.current !== page) return;
      if (!d && Date.now() - relaunched.current > BLIP_MS) {
        relaunched.current = Date.now();
        return setRun((n) => n + 1);
      }
      setMissing({ path: page, outage: d ?? 'page' });
    };
    const onEvent = (e: Event) => void lost(String((e as CustomEvent).detail));
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === MISSING_MESSAGE) void lost(String(e.data.path));
    };
    window.addEventListener(MISSING_EVENT, onEvent);
    navigator.serviceWorker?.addEventListener('message', onMessage);
    return () => {
      window.removeEventListener(MISSING_EVENT, onEvent);
      navigator.serviceWorker?.removeEventListener('message', onMessage);
    };
  }, []);

  const shown = missing?.path === path ? missing : null;
  return (
    <>
      {shown && (
        <OutagePanel
          key={run}
          first={shown.outage}
          home={path !== homeFor(path) || touched}
          onReady={() => {
            relaunched.current = Date.now();
            setMissing(null);
            setRun((n) => n + 1);
          }}
        />
      )}
      <div className={shown ? 'hidden' : 'contents'} onPointerDownCapture={touched ? undefined : () => setTouched(true)}>
        <Fragment key={run}>{children}</Fragment>
      </div>
    </>
  );
}
