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
    out.push(page);
  }
  if (!out.length) for (let n = 0; n < Math.min(3, Math.max(1, sets)); n++) out.push({ n });
  return out;
}
