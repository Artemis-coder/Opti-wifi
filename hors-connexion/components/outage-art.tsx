import { ART, type OutageArt } from '../art';

/** Dessin de secours, écrit dans la page : il s'affiche même sans réseau. Le contenu vient de art.ts, jamais d'une saisie. */
export function OutageDrawing({ art, className }: { art: OutageArt; className?: string }) {
  return <div className={`oups-dessin ${className ?? ''}`} aria-hidden dangerouslySetInnerHTML={{ __html: ART[art] }} />;
}
