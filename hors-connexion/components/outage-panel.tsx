'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Loader2, RotateCw } from 'lucide-react';
import { buttonClassName } from '@/components/ui/Button';
import { cn } from '@/lib/utils/cn';
import { diagnose } from '../diagnose';
import { homeFor, isKept, justTried, markTry } from '../kept';
import { HOME, LOOKING, OOPS, OUTAGE, RETRY, RETRYING, type Outage } from '../texts';
import { OutageDrawing } from './outage-art';

/** Sans connexion, on regarde souvent ; OptiSpace en panne, on le laisse respirer. Page en erreur : à la personne de décider. */
const WATCH_MS: Record<Outage, number | null> = { offline: 8_000, down: 30_000, page: null };

interface Props {
  /** Ce qu'on sait déjà ; null : à chercher */
  first: Outage | null;
  /** Ce qu'on affiche quand OptiSpace répond au test de connexion et que l'écran est encore là */
  otherwise?: Outage;
  /** Relance vraiment la page. Appelé seulement quand OptiSpace répond. */
  onReady: () => void | Promise<void>;
  /** Vérification de plus avant onReady (ex. : la base répond-elle ?) */
  check?: () => Promise<boolean>;
  /** Occupe tout l'écran (sinon : la place du contenu, menu gardé) */
  full?: boolean;
  /** Lien vers le tableau de bord gardé sur l'appareil, s'il existe */
  home?: boolean;
}

/**
 * L'écran « Oups ! » : dit d'où vient le problème, relance la page sur « Réessayer », et repart tout seul quand la
 * connexion revient.
 */
export function OutagePanel({ first, otherwise = 'page', onReady, check, full = false, home = true }: Props) {
  const path = usePathname() ?? '/';
  const [outage, setOutage] = useState<Outage | null>(first);
  const [busy, setBusy] = useState(false);
  // la page a encore échoué après « Réessayer » : cet écran a pu être remplacé par le même
  const [failed, setFailed] = useState(() => justTried(path));
  const [homeKept, setHomeKept] = useState(false);
  const [again] = useState(failed);
  /** Vérification en cours ; `loud` : demandée par la personne, il faut lui répondre. */
  const running = useRef<{ loud: boolean } | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const homeUrl = homeFor(path);

  // Dernières versions des fonctions reçues : une nouvelle fonction à chaque rendu ne relance pas la surveillance
  const actions = useRef({ onReady, check });
  useEffect(() => {
    actions.current = { onReady, check };
  });

  /** Où est le problème ? null : tout répond. */
  const look = useCallback(async (): Promise<Outage | null> => {
    const d = await diagnose();
    if (d) return d;
    return actions.current.check && !(await actions.current.check().catch(() => false)) ? otherwise : null;
  }, [otherwise]);

  useEffect(() => {
    let gone = false;
    void look().then((d) => !gone && setOutage(d ?? otherwise));
    void isKept(homeUrl).then((k) => !gone && setHomeKept(k));
    return () => {
      gone = true;
    };
  }, [look, otherwise, homeUrl]);

  // l'écran remplace ce qui était lu : un lecteur d'écran doit l'apprendre ; après un essai, le focus reste sur le bouton
  useEffect(() => (again ? button : heading).current?.focus({ preventScroll: true }), [again]);

  /** `loud` faux : essai automatique, qui ne dit rien s'il échoue. */
  const attempt = useCallback(
    async (loud: boolean) => {
      if (loud) {
        setBusy(true);
        markTry(path);
      }
      // un essai automatique est déjà parti : la personne attend son résultat
      if (running.current) {
        running.current.loud ||= loud;
        return;
      }
      const run = { loud };
      running.current = run;
      const d = await look();
      if (!d) await actions.current.onReady();
      running.current = null;
      setBusy(false);
      if (run.loud) setFailed(true); // visible seulement si l'écran est encore là
      if (d) setOutage(d);
    },
    [look, path],
  );

  const every = outage && WATCH_MS[outage];
  useEffect(() => {
    if (!every) return;
    const quiet = () => void (document.hidden ? undefined : attempt(false));
    const timer = window.setInterval(quiet, every);
    window.addEventListener('online', quiet);
    document.addEventListener('visibilitychange', quiet);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', quiet);
      document.removeEventListener('visibilitychange', quiet);
    };
  }, [every, attempt]);

  const t = outage ? OUTAGE[outage] : { ...LOOKING, art: 'looking' as const, again: '' };
  const Tag = full ? 'main' : 'section';
  return (
    <Tag
      data-outage={outage ?? 'looking'}
      className={cn(
        'flex flex-col items-center justify-center px-5 py-10 text-center text-foreground [@media(max-height:480px)]:py-4',
        full ? 'min-h-dvh flex-1 bg-background' : 'min-h-[calc(100dvh-14rem)] lg:min-h-[calc(100dvh-7rem)]',
      )}
    >
      <div className="grid w-full max-w-sm justify-items-center [@media(max-height:480px)]:max-w-[480px]">
        <OutageDrawing art={t.art} className="w-full max-w-60 [@media(max-height:480px)]:max-w-28" />
        {/* la cause peut changer pendant que l'écran est ouvert : le changement est annoncé */}
        <div aria-live="polite">
          <h1 ref={heading} tabIndex={-1} className="mt-5 text-balance text-xl font-semibold leading-tight tracking-tight outline-none [@media(max-height:480px)]:mt-2">
            <span className="mb-1 block text-3xl font-bold [@media(max-height:480px)]:text-2xl">{OOPS}</span> {t.title}
          </h1>
          <p className="mt-2 text-pretty text-[15px] leading-relaxed text-[#63636c] dark:text-muted">{t.text}</p>
        </div>
        {/* aria-disabled et non disabled : un bouton désactivé perd le focus du clavier */}
        <button
          ref={button}
          type="button"
          onClick={() => !busy && void attempt(true)}
          aria-disabled={busy}
          className={buttonClassName({ size: 'lg', className: 'mt-6 h-12 w-full max-w-60 aria-disabled:cursor-wait aria-disabled:opacity-100 dark:bg-brand-600 dark:hover:bg-brand-700 [@media(max-height:480px)]:mt-3' })}
        >
          {busy ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <RotateCw className="size-4" aria-hidden />} {busy ? RETRYING : RETRY}
        </button>
        {home && homeKept && outage === 'offline' && (
          // lien ordinaire : la page gardée est ouverte par le service worker, sans rien demander au réseau
          <a href={homeUrl} className="mt-2 inline-flex min-h-12 items-center rounded-xl px-4 text-sm font-medium text-brand-700 outline-none dark:text-brand-400 hover:underline focus-visible:ring-2 focus-visible:ring-focus">
            {HOME}
          </a>
        )}
        <p role="status" className="mt-2 min-h-5 text-sm">
          {busy ? <span className="sr-only">{RETRYING}</span> : failed ? t.again : ''}
        </p>
      </div>
    </Tag>
  );
}
