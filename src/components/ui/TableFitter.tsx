'use client';

import { useEffect } from 'react';

/**
 * Ajuste tous les tableaux de liste à la largeur de l'écran (à partir de 768 px), une ligne
 * par cellule :
 * - si le tableau tient, rien ne change ;
 * - sinon les marges se réduisent et les colonnes de texte se partagent la place, coupées par
 *   « … » (texte complet au survol). Montants, statuts et boutons ne sont jamais coupés ;
 * - si même cela ne suffit pas, le tableau défile à l'intérieur de son cadre.
 * Concerne les tableaux de `ResponsiveTable` (`.responsive-table`) et des blocs
 * `[data-fit-table]`. Un tableau avec un <colgroup> garde ses largeurs définies à la main.
 * Monté une seule fois (layout racine).
 */

const CONTAINERS = '.responsive-table, [data-fit-table]';
/** Largeur minimale d'une colonne de texte quand la place manque. */
const MIN_TEXT = 80;
/** Contenu qui n'a plus de sens une fois coupé : montant, étiquette de statut, bouton, champ. */
const AMOUNT = /^[-+−]?\s*\d[\d\s]*F\s*CFA/;
/** Numéro de téléphone ou date : court, et inutile une fois coupé. */
const PHONE_OR_DATE = /^(\+?\d[\d\s]{7,}|\d{1,2} \p{L}+\.? \d{4}(,? \d{2}:\d{2})?)$/u;
const CONTROLS = 'button, .button, input, select';
const BADGE = '.chip:not(.truncate)';

/** Largeur du plus long mot d'un en-tête (il peut passer à la ligne entre les mots). */
let ruler: CanvasRenderingContext2D | null = null;
function headerMin(th: HTMLElement) {
  ruler ??= document.createElement('canvas').getContext('2d');
  if (!ruler) return 0;
  const style = getComputedStyle(th);
  ruler.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const spacing = parseFloat(style.letterSpacing) || 0;
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const upper = style.textTransform === 'uppercase';
  const words = (th.textContent ?? '').trim().split(/\s+/);
  return Math.ceil(Math.max(0, ...words.map((w) => ruler!.measureText(upper ? w.toUpperCase() : w).width + spacing * w.length)) + padding + 2);
}

/** Largeur du texte seul d'un élément (sans la place vide autour). */
function textWidth(el: Element) {
  const range = document.createRange();
  range.selectNodeContents(el);
  return range.getBoundingClientRect().width;
}

/**
 * Largeur sous laquelle une cellule perd quelque chose d'important : ses boutons, un montant, une
 * date, une étiquette. Un texte long placé à côté peut, lui, être coupé par « … ».
 */
function neededWidth(cell: HTMLTableCellElement) {
  const text = cell.textContent?.trim() ?? '';
  if (!text && !cell.childElementCount) return 0;
  const parts = Array.from(cell.querySelectorAll(BADGE), (b) => b.getBoundingClientRect().width);
  const controls = Array.from(cell.querySelectorAll(CONTROLS), (c) => c.getBoundingClientRect()).filter((r) => r.width > 0);
  if (controls.length) parts.push(Math.max(...controls.map((r) => r.right)) - Math.min(...controls.map((r) => r.left)));
  if (AMOUNT.test(text) || PHONE_OR_DATE.test(text)) parts.push(textWidth(cell));
  else {
    for (const el of Array.from(cell.querySelectorAll('*'))) {
      if (!el.childElementCount && AMOUNT.test(el.textContent?.trim() ?? '')) parts.push(textWidth(el));
    }
  }
  if (!parts.length) return 0;
  const style = getComputedStyle(cell);
  return Math.ceil(Math.max(...parts) + parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + 1);
}

/** Partage `room` entre des colonnes de texte (minimum garanti) : on rogne d'abord les plus larges. */
function shareRoom(natural: number[], min: number[], room: number) {
  const out = min.slice();
  let left = room - min.reduce((a, b) => a + b, 0);
  const order = natural.map((w, i) => ({ w: w - min[i], i })).sort((a, b) => a.w - b.w);
  order.forEach(({ w, i }, k) => {
    const part = Math.floor(left / (order.length - k));
    const extra = Math.max(0, Math.min(w, part));
    out[i] += extra;
    left -= extra;
  });
  return out;
}

function fitTable(table: HTMLTableElement, avail: number) {
  if (table.querySelector('colgroup') || table.dataset.fit === 'off') return;
  const headRow = table.tHead?.rows[0] ?? table.rows[0];
  if (!headRow) return;
  const cells = Array.from(headRow.cells);
  if (!cells.length || cells.some((c) => c.colSpan > 1)) return;

  // Largeurs naturelles (sur une ligne)
  const measure = () => cells.map((c) => Math.ceil(c.getBoundingClientRect().width));
  table.classList.add('fit-table');
  table.classList.remove('fit-tight');
  table.style.tableLayout = 'auto';
  table.style.width = 'max-content';
  cells.forEach((c) => (c.style.width = ''));
  const total = measure().reduce((a, b) => a + b, 0);

  if (total <= avail) {
    table.style.width = '100%';
    return;
  }

  // La place manque : marges réduites, en-têtes sur plusieurs lignes, puis textes longs coupés
  table.classList.add('fit-tight', 'fit-measure');
  const body = measure();
  table.classList.remove('fit-measure');
  const natural = body.map((w, i) => (w === 0 ? 0 : Math.max(w, headerMin(cells[i])))); // 0 : colonne masquée
  // Minimum de chaque colonne : l'en-tête lisible, quelques lettres, et ce qui ne se coupe pas
  const mins = natural.map((w, i) => {
    if (w === 0) return 0;
    let min = Math.max(MIN_TEXT, headerMin(cells[i]));
    for (const section of Array.from(table.tBodies)) {
      for (const row of Array.from(section.rows)) {
        if (row.cells.length === cells.length) min = Math.max(min, neededWidth(row.cells[i]));
      }
    }
    return Math.min(w, min);
  });
  // Même les textes réduits au minimum ne suffisent pas : le tableau garde des colonnes
  // lisibles et défile dans son cadre, plutôt que de couper les montants et les statuts.
  const widths = shareRoom(natural, mins, Math.max(avail, mins.reduce((a, b) => a + b, 0)));
  const sum = widths.reduce((a, b) => a + b, 0);
  cells.forEach((c, i) => (c.style.width = `${widths[i]}px`));
  table.style.width = sum > avail ? `${sum}px` : '100%';
  table.style.tableLayout = 'fixed';
}

function fitAll(watch: (root: HTMLElement) => void) {
  const desktop = window.matchMedia('(min-width: 768px)').matches;
  if (!desktop) {
    // Téléphone (ou tablette redressée) : les cartes reprennent leur largeur normale
    document.querySelectorAll<HTMLTableElement>('table.fit-table').forEach((table) => {
      table.classList.remove('fit-table', 'fit-tight');
      table.style.width = '';
      table.style.tableLayout = '';
      Array.from(table.rows[0]?.cells ?? []).forEach((c) => (c.style.width = ''));
    });
    return;
  }
  document.querySelectorAll<HTMLElement>(CONTAINERS).forEach((root) => {
    // Ignorer les blocs masqués
    if (root.getClientRects().length === 0) return;
    const avail = root.clientWidth;
    if (avail <= 0) return;
    watch(root);
    root.querySelectorAll('table').forEach((t) => fitTable(t, avail));
  });
}

/** Texte complet au survol d'une cellule coupée. */
function showFullText(e: MouseEvent) {
  const target = e.target as HTMLElement | null;
  const el = target?.closest<HTMLElement>('.fit-table td, .fit-table th, .fit-table td *');
  if (!el || el.title) return;
  if (el.scrollWidth > el.clientWidth + 1) {
    const text = el.textContent?.trim();
    if (text) el.title = text;
  }
}

export function TableFitter() {
  useEffect(() => {
    let frame = 0;
    // Le cadre peut changer de largeur sans que la fenêtre bouge (menu affiché après coup)
    const known = new WeakMap<Element, number>();
    const sizes = new ResizeObserver((entries) => {
      if (entries.some((e) => known.get(e.target) !== (e.target as HTMLElement).clientWidth)) schedule();
    });
    const watch = (root: HTMLElement) => {
      if (!known.has(root)) sizes.observe(root);
      known.set(root, root.clientWidth);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => fitAll(watch));
    };
    schedule();
    // Contenu des pages (listes chargées, filtres) : pas les attributs, que l'ajusteur modifie lui-même
    const observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener('resize', schedule);
    // Police définitive chargée après coup : les textes changent de largeur
    document.fonts?.addEventListener('loadingdone', schedule);
    document.fonts?.ready.then(schedule);
    document.addEventListener('mouseover', showFullText);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      sizes.disconnect();
      window.removeEventListener('resize', schedule);
      document.fonts?.removeEventListener('loadingdone', schedule);
      document.removeEventListener('mouseover', showFullText);
    };
  }, []);
  return null;
}
