// Pages: each page is a whole new tab screen with its own bookmarks, widgets and layout, over the shared
// background and dock. A page is one of the six bookmark lists (set0 to set5), so nothing moves in storage.
// The synced item "pages" lists them in order; without it, the old Bookmark sets setting says how many there are.
import { cleanLayout, type Layout } from './layout';
import { readSettings, type Settings } from './settings';

/** The settings each page keeps for itself once it has been arranged. Everything else is shared. */
export const PAGE_KEYS = ['layout', 'greet', 'search', 'bookmarks', 'cardGreet', 'cardBm'] as const;
export type Lay = Pick<Settings, (typeof PAGE_KEYS)[number]>;
export interface Page {
  /** The number of its bookmark list, 0 to 5. Widgets name their page by it. */
  n: number;
  /** The icon shown when the page bar uses Icons. */
  ic?: string;
  /** Its own layout. A page without one follows the shared settings. */
  lay?: Lay;
  /** Its own Custom layout. */
  free?: Layout;
  /** Its own background (Background, Only on this page). Without one it shares the background. */
  look?: Look;
  /** Opens by itself: on these days, between these times. */
  at?: At;
}
/** The background settings a page can keep for itself. */
export const BG_KEYS = ['bg', 'bgPrev', 'wall', 'tod', 'wpPick', 'wpPre', 'dim'] as const;
export type Look = Pick<Settings, (typeof BG_KEYS)[number]>;
export const pickBg = (s: Settings): Look => Object.fromEntries(BG_KEYS.map((k) => [k, s[k]])) as Look;
/** A schedule: d holds the days (1 is Sunday, 2 Monday, up to 64 for Saturday); s and e are minutes from midnight.
 *  An end before the start runs past midnight. */
export interface At {
  d: number;
  s: number;
  e: number;
}
/** The schedules of the pages, with the settings each one paints, for the first frame: [d, s, e, page, settings]. */
export const SCHED_CACHE = 'nx-sched';
export function readAt(v: unknown): At | null {
  const { d, s, e } = (v ?? {}) as At;
  const min = (m: number) => Number.isInteger(m) && m >= 0 && m < 1440;
  return Number.isInteger(d) && d > 0 && d < 128 && min(s) && min(e) && s !== e ? { d, s, e } : null;
}
/** Whether a schedule covers this moment. Past midnight, it is today's day that counts. */
export function inHours(d: number, s: number, e: number, now = new Date()): boolean {
  const m = now.getHours() * 60 + now.getMinutes();
  return ((d >> now.getDay()) & 1) === 1 && (s < e ? m >= s && m < e : m >= s || m < e);
}
export const MAX_PAGES = 6;

export const pick = (s: Settings): Lay => Object.fromEntries(PAGE_KEYS.map((k) => [k, s[k]])) as Lay;

/** The saved page list, checked. With none saved, the bookmark sets on screen become the pages. */
export function readPages(raw: unknown, sets: number): Page[] {
  const out: Page[] = [];
  for (const p of Array.isArray(raw) ? raw : []) {
    const n = p?.n;
    if (!Number.isInteger(n) || n < 0 || n >= MAX_PAGES || out.some((o) => o.n === n)) continue;
    const page: Page = { n };
    if (typeof p.ic === 'string' && /^[a-z]{2,10}$/.test(p.ic)) page.ic = p.ic;
    if (p.lay && typeof p.lay === 'object') page.lay = pick(readSettings(p.lay));
    if (p.free && typeof p.free === 'object') page.free = cleanLayout(p.free);
    if (p.look && typeof p.look === 'object') page.look = pickBg(readSettings(p.look));
    const at = readAt(p.at);
    if (at) page.at = at;
    out.push(page);
  }
  if (!out.length) for (let n = 0; n < Math.min(3, Math.max(1, sets)); n++) out.push({ n });
  return out;
}
