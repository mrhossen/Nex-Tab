// Small pieces the widget faces share: building nodes, dates, and the drawn bar, ring and clock dial.
import type { Shape, WType } from './types';

export interface Widget {
  id: string;
  type: WType;
  /** Shape, design, style (card, tint, solid, clear, photo, pat) and color (0 is the page accent, 1 to 6 a hue). */
  z: Shape;
  v: string;
  k: string;
  c: number;
  /** The Photo style's picture and the Pattern style's pattern. */
  b: string;
  p: string;
  /** The corner it is nearest to, and how many grid steps it sits from it. */
  a: string;
  gx: number;
  gy: number;
  d: Record<string, unknown>;
  /** The page it lives on (its bookmark list number), or none for every page. */
  pg?: number;
}
export interface Ctx {
  save: (w: Widget, typing?: boolean) => void;
  /** Draws the card again and puts the keyboard focus back on the nth match of sel, if given. */
  redraw: (w: Widget, sel?: string, i?: number) => void;
  /** Opens (or draws again) the card's edit page in its options, and returns it. */
  edit: (w: Widget) => HTMLElement | null;
  /** Closes the options and puts the keyboard focus back on the card. */
  close: (w: Widget) => void;
  card: (w: Widget) => HTMLElement | null;
  all: () => Widget[];
  /** Shows a short message with Undo for 7 seconds. */
  toast: (text: string, undo: () => void) => void;
  /** Set in the gallery: show example content, and touch no network, permission or storage. */
  demo?: true;
}
/** One widget's own file. clean checks saved data; draw fills the card; edit fills the options' edit page. */
export interface Face {
  clean: (d: Record<string, unknown>) => Record<string, unknown>;
  draw: (card: HTMLElement, w: Widget, ctx: Ctx) => void;
  edit?: (box: HTMLElement, w: Widget, ctx: Ctx) => void;
  /** Redrawn once a minute ('min'), or by the face itself. */
  tick?: 'min';
  added?: (w: Widget) => void;
  removed?: (w: Widget) => void;
  restored?: (w: Widget) => void;
  /** Takes changed storage keys that belong to this widget, such as Project links' projects. */
  take?: (data: Record<string, unknown>) => boolean;
  paste?: (w: Widget, text: string) => boolean;
  stop?: () => void;
  wake?: (ctx: Ctx) => void;
}

/** The small cross on a row's Delete button, shared by the faces' edit pages. */
export const X = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>';
type Kid = Node | string | null | undefined | false;
export const put = (box: Element, ...kids: Kid[]): void => box.append(...(kids.filter((k) => k || k === '0') as (Node | string)[]));
export function mk<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  put(n, ...kids);
  return n;
}
export function btn(cls: string, text: string, fn: () => void, label?: string): HTMLButtonElement {
  const b = mk('button', cls, text);
  b.type = 'button';
  if (label) b.setAttribute('aria-label', label);
  b.addEventListener('click', fn);
  return b;
}
export function field(props: Partial<HTMLInputElement>, label: string, tag: 'input' | 'textarea' = 'input'): HTMLInputElement {
  const f = Object.assign(mk(tag as 'input', 'w-field'), { autocomplete: 'off', ...props });
  if (tag === 'input' && !props.type) f.type = 'text';
  f.setAttribute('aria-label', label);
  return f;
}
export const onEnter = (el: HTMLElement, fn: () => void) =>
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing && !(el instanceof HTMLTextAreaElement)) {
      e.preventDefault();
      fn();
    }
  });
export const check = (on: boolean, fn: (on: boolean) => void, label?: string): HTMLInputElement => {
  const cb = Object.assign(mk('input'), { type: 'checkbox', checked: on });
  if (label) cb.setAttribute('aria-label', label);
  cb.addEventListener('change', () => fn(cb.checked));
  return cb;
};

export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
export const pad2 = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
export const parseDay = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const isDay = (k: unknown): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(+parseDay(k));
export const plusDays = (n: number) => {
  const d = parseDay(dayKey());
  d.setDate(d.getDate() + n);
  return d;
};
export const daysTo = (k: string) => Math.round((+parseDay(k) - +parseDay(dayKey())) / 864e5);
export const dfmt = (d: Date, o: Intl.DateTimeFormatOptions) => d.toLocaleDateString(undefined, o);
export const pc = (p: number, dp = 0) => (p * 100).toFixed(dp) + '%';
export const H12 = (() => {
  try {
    return !!new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hour12;
  } catch {
    return false;
  }
})();
export const fmtT = (hh: number, mm: number) => `${H12 ? hh % 12 || 12 : pad2(hh)}:${pad2(mm)}`;
export const ampm = (hh: number) => (H12 ? (hh < 12 ? 'AM' : 'PM') : '');
/** The week starts on the day the browser's language uses. */
export const WEEK0 = (() => {
  try {
    const L = new Intl.Locale(navigator.language) as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } };
    const wi = L.weekInfo ?? L.getWeekInfo?.();
    return wi ? wi.firstDay % 7 : 1;
  } catch {
    return 1;
  }
})();
export const weekNo = (d: Date) => {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((+t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
};
export const dayOfYear = (d: Date) => Math.round((+parseDay(dayKey(d)) - +new Date(d.getFullYear(), 0, 1)) / 864e5) + 1;
/** How far through the day, week, month and year we are. */
export function progress() {
  const now = new Date(), y = now.getFullYear(), part = (a: Date, b: Date) => (+now - +a) / (+b - +a);
  const w0 = plusDays(-((now.getDay() - WEEK0 + 7) % 7)), w1 = new Date(w0), yEnd = new Date(y + 1, 0, 1);
  w1.setDate(w1.getDate() + 7);
  return {
    y,
    left: Math.round((+yEnd - +parseDay(dayKey())) / 864e5) - 1,
    days: Math.round((+yEnd - +new Date(y, 0, 1)) / 864e5),
    rows: [['Day', part(plusDays(0), plusDays(1))], ['Week', part(w0, w1)], ['Month', part(new Date(y, now.getMonth(), 1), new Date(y, now.getMonth() + 1, 1))], ['Year', part(new Date(y, 0, 1), yEnd)]] as [string, number][],
  };
}

export const kick = (text: string) => mk('div', 'nw-k', text);
export const grow = () => mk('div', 'nw-grow');
export const row = (cls: string, ...kids: Kid[]) => mk('div', 'nw-row ' + cls, ...kids);
export const col = (cls: string, ...kids: Kid[]) => mk('div', 'nw-col ' + cls, ...kids);
export const s = (text: string, cls = '') => mk('div', 'nw-s ' + cls, text);
export const big = (text: string, cls = '', ...more: Kid[]) => mk('div', 'nw-big ' + cls, text, ...more);
export function bar(p: number): HTMLElement {
  const b = mk('div', 'nw-bar', mk('span'));
  (b.firstChild as HTMLElement).style.width = pc(clamp(p, 0, 1), 1);
  return b;
}
export function ring(p: number, size: number, inner: Kid[], sw = 10): HTMLElement {
  const r = 50 - sw / 2, C = 2 * Math.PI * r, box = mk('div', 'nw-ring');
  box.style.width = box.style.height = size + 'px';
  box.style.fontSize = Math.max(11, size * 0.2) + 'px';
  box.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--seg-track)" stroke-width="${sw}"/><circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--wa)" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(C * clamp(p, 0, 1)).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/></svg>`;
  box.append(mk('div', 'nw-ring-in', ...inner));
  return box;
}
export const b = (text: string) => mk('b', '', text);
export const sm = (text: string) => mk('small', '', text);

/** An analog clock face. */
export function dial(hh: number, mm: number, size: number, o: { nums?: boolean; night?: boolean } = {}): HTMLElement {
  const box = mk('div', 'nw-dial');
  let marks = '';
  for (let i = 0; i < 12; i++) marks += `<line class="t" x1="50" y1="${i % 3 ? 7 : 6}" x2="50" y2="${i % 3 ? 10.5 : 13}" transform="rotate(${i * 30} 50 50)"/>`;
  if (o.nums) marks += [[12, 50, 22], [3, 79, 50], [6, 50, 79], [9, 21, 50]].map(([n, x, y]) => `<text x="${x}" y="${y}">${n}</text>`).join('');
  box.style.width = box.style.height = size + 'px';
  if (o.night) box.dataset.night = '';
  box.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="nw-face" cx="50" cy="50" r="48"/>${marks}<line class="nw-hh" x1="50" y1="50" x2="50" y2="27" transform="rotate(${((hh % 12) + mm / 60) * 30} 50 50)"/><line class="nw-mh" x1="50" y1="50" x2="50" y2="${o.nums ? 15 : 13}" transform="rotate(${mm * 6} 50 50)"/><circle class="nw-pin" cx="50" cy="50" r="3.4"/></svg>`;
  return box;
}
/** A month as a grid of days. Days in dots get a small mark. */
export function monthGrid(y: number, mth: number, cls: string, dots: Set<string>): HTMLElement {
  const g = mk('div', 'nw-cal ' + cls), lead = (new Date(y, mth, 1).getDay() - WEEK0 + 7) % 7, n = new Date(y, mth + 1, 0).getDate(), today = dayKey();
  for (let i = 0; i < 7; i++) g.append(mk('span', 'nw-cal-h', dfmt(new Date(2024, 0, 7 + WEEK0 + i), { weekday: 'narrow' }))); // 7 January 2024 was a Sunday
  for (let i = 0; i < lead; i++) g.append(mk('span'));
  for (let d = 1; d <= n; d++) {
    const k = dayKey(new Date(y, mth, d));
    g.append(mk('span', 'nw-cal-d' + (k === today ? ' on' : '') + (dots.has(k) ? ' ev' : ''), String(d)));
  }
  return g;
}
/** This week (or more) as a strip of days. */
export function weekStrip(dots: Set<string>, weeks = 1): HTMLElement {
  const g = mk('div', 'nw-week'), start = plusDays(-((new Date().getDay() - WEEK0 + 7) % 7)), today = dayKey();
  for (let i = 0; i < 7 * weeks; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    const k = dayKey(d);
    g.append(mk('span', 'nw-wd' + (k === today ? ' on' : '') + (dots.has(k) ? ' ev' : ''), sm(dfmt(d, { weekday: 'narrow' })), b(String(d.getDate()))));
  }
  return g;
}
