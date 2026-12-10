// Reading a bookmarks file: the .html file every browser exports, in the old Netscape format. Strict: only that kind
// of file, only http and https addresses, and limits on size, folders and depth. Used by ui/import.ts.
import type { Bookmark } from './bookmarks';

export interface Group {
  name: string;
  items: Bookmark[];
}
export const MAX_FILE = 5e6;
const MAX_GROUPS = 40, MAX_DEPTH = 8;
const text = (el: Element | null) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();
/** A web address, the way the bookmark form saves one, or null for anything else. */
function web(raw: string | null): URL | null {
  if (!raw || raw.length > 2048 || !/^https?:\/\/[^/\s]/i.test(raw)) return null;
  try {
    return new URL(raw);
  } catch {
    return null;
  }
}

/** The folders in a bookmarks file, each with the web links straight inside it, in file order. Null when the file is
 *  not a bookmarks file. */
export function parse(html: string): Group[] | null {
  if (html.length > MAX_FILE || !/^\s*<!DOCTYPE NETSCAPE-Bookmark-file-1>/i.test(html)) return null;
  // A parsed document runs no scripts and loads nothing, not even the icons in the file.
  const top = new DOMParser().parseFromString(html, 'text/html').querySelector('dl');
  if (!top) return null;
  const out: Group[] = [];
  const walk = (dl: Element, name: string, depth: number) => {
    const g: Group = { name, items: [] }, subs: [Element, string][] = [];
    for (const dt of dl.children) {
      if (dt.tagName !== 'DT') continue;
      const a = dt.querySelector(':scope > a'), h = dt.querySelector(':scope > h3'), sub = dt.querySelector(':scope > dl');
      const u = web(a?.getAttribute('href') ?? null);
      if (u) g.items.push({ name: text(a).slice(0, 24) || u.hostname.replace(/^www\./, '').slice(0, 24), url: u.href.replace(/\/$/, '') });
      else if (h && sub) subs.push([sub, text(h).slice(0, 24) || 'Folder']);
    }
    if (g.items.length && out.length < MAX_GROUPS) out.push(g);
    if (depth < MAX_DEPTH) for (const [s, n] of subs) walk(s, n, depth + 1);
  };
  walk(top, 'Bookmarks', 0);
  return out;
}

