// Bookmarks the person adds by hand. Up to 6 named lists of 12 each, one for each page.

export interface Bookmark {
  name: string;
  url: string;
  /** Optional shortcut typed as the first word in the search bar. */
  key?: string;
  /** Id of an icon uploaded on this device (see core/icons.ts). */
  ic?: string;
  /** A ready-made icon, a file in sites/ (see sites/sitelist.ts): the name of a one-color drawing, or the file name of
   *  a site's own logo, such as tinypng.png. An uploaded icon wins over it. */
  si?: string;
  /** Background color of this bookmark's tile, as #rrggbb. */
  bg?: string;
  /** Size of the icon inside the tile, in percent (50 to 150). */
  sc?: number;
  /** A folder: its id. Its bookmarks are synced as their own item, f_<id>, and the entry has no address. */
  fd?: string;
}
export interface BookmarkSet {
  name: string;
  items: Bookmark[];
}

export const MAX_BOOKMARKS = 12;
export const SET_NAMES = ['Home', 'Work', 'Play', 'Page 4', 'Page 5', 'Page 6'] as const;
export const KEY_RE = /^[a-z0-9]{1,8}$/;
export const FOLDER_RE = /^[a-z0-9]{8}$/;

export const emptySets = (): BookmarkSet[] => SET_NAMES.map((name) => ({ name, items: [] }));

export function cleanItems(arr: unknown): Bookmark[] {
  if (!Array.isArray(arr)) return [];
  const out: Bookmark[] = [];
  for (const b of arr) {
    // A folder in the list: a name and an id. What it holds is kept apart (see readFolders).
    if (b && typeof b.fd === 'string' && FOLDER_RE.test(b.fd) && typeof b.name === 'string') {
      if (out.length < MAX_BOOKMARKS) out.push({ name: b.name.slice(0, 24), url: '', fd: b.fd });
      continue;
    }
    if (!b || typeof b.name !== 'string' || typeof b.url !== 'string' || !/^https?:\/\/[^/\s]/i.test(b.url)) continue;
    const item: Bookmark = { name: b.name.slice(0, 24), url: b.url.slice(0, 2048) };
    if (typeof b.key === 'string' && KEY_RE.test(b.key)) item.key = b.key;
    if (typeof b.ic === 'string' && /^[a-z0-9]{8}$/.test(b.ic)) item.ic = b.ic;
    if (typeof b.si === 'string' && /^[a-z0-9_]{1,40}(\.(png|webp))?$/.test(b.si)) item.si = b.si;
    if (typeof b.bg === 'string' && /^#[0-9a-f]{6}$/i.test(b.bg)) item.bg = b.bg.toLowerCase();
    if (typeof b.sc === 'number' && Number.isFinite(b.sc)) {
      const sc = Math.min(150, Math.max(50, Math.round(b.sc / 10) * 10));
      if (sc !== 100) item.sc = sc;
    }
    out.push(item);
    if (out.length >= MAX_BOOKMARKS) break;
  }
  return out;
}

/** What a folder holds: up to 12 bookmarks, and never another folder. */
export const cleanFolder = (v: unknown): Bookmark[] => cleanItems((v as { items?: unknown } | null)?.items).filter((b) => !b.fd);
/** Every folder's bookmarks, by folder id. */
export function readFolders(v: unknown): Record<string, Bookmark[]> {
  const out: Record<string, Bookmark[]> = {};
  if (v && typeof v === 'object') for (const [id, f] of Object.entries(v)) if (FOLDER_RE.test(id)) out[id] = cleanFolder({ items: f });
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

/** Six lists always exist; the pages say which ones show. */
export function readSets(saved: unknown): BookmarkSet[] {
  const list = Array.isArray(saved) ? saved : [];
  return SET_NAMES.map((_, i) => cleanSet(list[i], i));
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

/** Dark or light text for a tile's own background color, whichever reads better. */
export const inkOn = (hex: string): string => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.35 ? '#111318' : '#ffffff';
};

/** Puts a bookmark's own color and icon size on its tile icon (or the editor preview). */
export function styleTileIcon(icon: HTMLElement, b: Pick<Bookmark, 'bg' | 'sc'>): void {
  icon.style.background = b.bg ?? '';
  icon.style.borderColor = b.bg ? 'transparent' : '';
  icon.style.color = b.bg ? inkOn(b.bg) : '';
  if (b.bg) icon.dataset.ownBg = '';
  else delete icon.dataset.ownBg;
  if (b.sc && b.sc !== 100) icon.style.setProperty('--ic-sc', String(b.sc / 100));
  else icon.style.removeProperty('--ic-sc');
}
