// Bookmarks the person adds by hand. Up to 3 named sets of 12 each.

export interface Bookmark {
  name: string;
  url: string;
  /** Optional shortcut typed as the first word in the search bar. */
  key?: string;
  /** Id of an icon uploaded on this device (see core/icons.ts). */
  ic?: string;
}
export interface BookmarkSet {
  name: string;
  items: Bookmark[];
}

export const MAX_BOOKMARKS = 12;
export const SET_NAMES = ['Home', 'Work', 'Play'] as const;
export const KEY_RE = /^[a-z0-9]{1,8}$/;

export const emptySets = (): BookmarkSet[] => SET_NAMES.map((name) => ({ name, items: [] }));

export function cleanItems(arr: unknown): Bookmark[] {
  if (!Array.isArray(arr)) return [];
  const out: Bookmark[] = [];
  for (const b of arr) {
    if (!b || typeof b.name !== 'string' || typeof b.url !== 'string' || !/^https?:\/\/[^/\s]/i.test(b.url)) continue;
    const item: Bookmark = { name: b.name.slice(0, 24), url: b.url.slice(0, 2048) };
    if (typeof b.key === 'string' && KEY_RE.test(b.key)) item.key = b.key;
    if (typeof b.ic === 'string' && /^[a-z0-9]{8}$/.test(b.ic)) item.ic = b.ic;
    out.push(item);
    if (out.length >= MAX_BOOKMARKS) break;
  }
  return out;
}

export function cleanSet(saved: unknown, i: number): BookmarkSet {
  const set: BookmarkSet = { name: SET_NAMES[i] ?? 'Set', items: [] };
  if (!saved || typeof saved !== 'object') return set;
  const s = saved as { name?: unknown; items?: unknown };
  set.items = cleanItems(s.items);
  if (typeof s.name === 'string' && s.name.trim()) set.name = s.name.trim().slice(0, 12);
  return set;
}

/** Three sets always exist; the Bookmark sets setting says how many show. */
export function readSets(saved: unknown): BookmarkSet[] {
  const list = Array.isArray(saved) ? saved : [];
  return [0, 1, 2].map((i) => cleanSet(list[i], i));
}

export const hostOf = (url: string): string => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** 12 evenly spaced hues. The host name picks one, so a site always keeps its color. */
export const hueOf = (text: string): number => {
  let h = 5381;
  for (const c of text) h = ((h << 5) + h + c.charCodeAt(0)) >>> 0;
  return (h % 12) * 30 + 10;
};

/** A blank name becomes the site's name, such as Github for github.com. */
export const nameFor = (url: string): string => {
  const host = hostOf(url);
  const parts = host.split('.');
  const main = parts.length > 2 && parts[parts.length - 2].length <= 3 ? parts[parts.length - 3] : parts[parts.length - 2] ?? parts[0];
  const word = main || host;
  return (word.charAt(0).toUpperCase() + word.slice(1)).slice(0, 24);
};

/**
 * Sites whose own search page a shortcut opens directly. It never holds a general search engine:
 * any other site is searched through the person's default engine with site:, as the Web Store asks.
 */
const SITE_SEARCH: Record<string, (q: string, host: string) => string> = {
  'github.com': (q) => `https://github.com/search?q=${q}`,
  'youtube.com': (q) => `https://www.youtube.com/results?search_query=${q}`,
  'wikipedia.org': (q, host) => `https://${/^[a-z-]+\.wikipedia\.org$/.test(host) ? host : 'en.wikipedia.org'}/w/index.php?search=${q}`,
  'reddit.com': (q) => `https://www.reddit.com/search/?q=${q}`,
  'stackoverflow.com': (q) => `https://stackoverflow.com/search?q=${q}`,
  'amazon.com': (q) => `https://www.amazon.com/s?k=${q}`,
  'npmjs.com': (q) => `https://www.npmjs.com/search?q=${q}`,
  'developer.mozilla.org': (q) => `https://developer.mozilla.org/en-US/search?q=${q}`,
};

/** The site's own search address for a query, or null when the site is not in the table. */
export function siteSearchUrl(bookmarkUrl: string, text: string): string | null {
  const host = hostOf(bookmarkUrl).toLowerCase();
  const key = Object.keys(SITE_SEARCH).find((k) => host === k || host.endsWith('.' + k));
  return key ? SITE_SEARCH[key](encodeURIComponent(text), host) : null;
}
