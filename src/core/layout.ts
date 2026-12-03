// Page layout: where the greeting, the search bar and the bookmarks sit. x and y are how far a part is
// between the left and right edges and between the top and bottom (0 to 1), so a layout fits any window.
// w is a width in px. CSS places each part from these numbers, so no code runs to put it in place.
export type Part = 'greet' | 'search' | 'bm';
export interface Spot { x: number; y: number; w: number }
export type Layout = Record<Part, Spot>;
export const PARTS: Part[] = ['greet', 'search', 'bm'];
/** Width limits in px. The greeting has no box, so its handle sets the text size instead. */
export const WIDTHS: Record<Part, [number, number]> = { greet: [0, 0], search: [280, 900], bm: [240, 1100] };
export const LAY_CACHE = 'nx-layout';

const L = (g: number[], s: number[], b: number[]): Layout => ({ greet: { x: g[0], y: g[1], w: 0 }, search: { x: s[0], y: s[1], w: s[2] }, bm: { x: b[0], y: b[1], w: b[2] } });
/** The ready-made layouts. Centered is the plain column and needs none. */
export const LAYOUTS: Record<string, Layout> = {
  top: L([0.5, 0.36], [0.5, 0.08, 640], [0.5, 0.56, 640]),
  left: L([0.04, 0.34], [0.04, 0.5, 520], [0.04, 0.7, 520]),
  low: L([0.5, 0.22], [0.5, 0.9, 640], [0.5, 0.46, 640]),
};

const num = (v: unknown, d: number, lo: number, hi: number) => Math.round((typeof v === 'number' && v >= lo && v <= hi ? v : d) * 1000) / 1000;
/** A saved custom layout, checked. Anything missing or out of range starts in the middle. */
export function cleanLayout(raw: unknown): Layout {
  const r = (raw ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const out = {} as Layout;
  PARTS.forEach((k, i) => {
    const p = r[k] ?? {}, [lo, hi] = WIDTHS[k];
    out[k] = { x: num(p.x, 0.5, 0, 1), y: num(p.y, [0.3, 0.44, 0.58][i], 0, 1), w: hi ? Math.round(num(p.w, 640, lo, hi)) : 0 };
  });
  return out;
}

/** Sets the CSS variables that place each part, or clears them for the centered column. */
export function placeParts(stage: HTMLElement, lay: Layout | null): void {
  stage.toggleAttribute('data-layout', !!lay);
  for (const k of PARTS)
    for (const n of ['x', 'y', 'w'] as const) {
      const v = lay?.[k][n];
      if (v === undefined || (n === 'w' && !v)) stage.style.removeProperty(`--${k}-${n}`);
      else stage.style.setProperty(`--${k}-${n}`, n === 'w' ? v + 'px' : String(v));
    }
}
