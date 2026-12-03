// Recently closed tabs: your closed tabs and windows, newest first, up to 12. Chrome's sessions and tabs
// permissions are asked for when the widget is added and given back when it is removed.
import './more.css';
import { btn, col, grow, kick, mk, put, s, type Ctx, type Face, type Widget } from '../kit';
import { PERMS } from '../types';
import { allowed, hostOf, siteIcon, siteLink } from './site';

const NEED = PERMS.closed;
let hooked = false;
const ago = (t: number) => {
  const m = Math.round((Date.now() / 1000 - t) / 60);
  return m < 1 ? 'just now' : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`;
};
type Item = { id: string; title: string; url: string; t: number; n: number };
const DEMO: Item[] = [['Nex Tab · GitHub', 'https://github.com/'], ['Weather in Lisbon', 'https://open-meteo.com/'], ['Figma', 'https://figma.com/'], ['Inbox', 'https://mail.google.com/'], ['Chrome extensions', 'https://developer.chrome.com/'], ['Wikipedia', 'https://wikipedia.org/']]
  .map(([title, url], i) => ({ id: String(i), title, url, t: Date.now() / 1000 - (i + 1) * 420, n: i === 2 ? 4 : 0 }));
async function items(): Promise<Item[]> {
  const list = await chrome.sessions.getRecentlyClosed({ maxResults: 12 });
  return list.map((x) => {
    const tab = x.tab ?? x.window?.tabs?.[0];
    return { id: (x.tab?.sessionId ?? x.window?.sessionId) || '', title: tab?.title || hostOf(tab?.url ?? ''), url: tab?.url ?? '', t: x.lastModified, n: x.window ? x.window.tabs?.length ?? 0 : 0 };
  }).filter((x) => x.id && x.url);
}
function paint(card: HTMLElement, w: Widget, list: Item[], demo?: boolean): void {
  const z = card.dataset.z, restore = (it: Item) => (e: Event) => {
    e.preventDefault();
    if (!demo) void chrome.sessions.restore(it.id);
  };
  card.setAttribute('aria-label', `Recently closed tabs, ${list.length}`);
  if (!list.length) return put(card, kick('Recently closed'), s('Tabs you close show here, newest first.'));
  const label = (it: Item) => (it.n > 1 ? `${it.n} tabs · ${it.title}` : it.title);
  const rowOf = (it: Item) => {
    const a = siteLink(it.url, it.title, 'nw-link', siteIcon(it.url, it.title), mk('span', 'nw-el nw-grow', label(it)), mk('small', '', ago(it.t)));
    a.addEventListener('click', restore(it));
    a.setAttribute('aria-label', `Reopen ${label(it)}`);
    return a;
  };
  const tile = (it: Item) => {
    const a = siteLink(it.url, it.title, 'nw-tile', siteIcon(it.url, it.title, ' lg'), mk('span', 'nw-el', hostOf(it.url).replace(/^www\./, '')));
    a.addEventListener('click', restore(it));
    a.setAttribute('aria-label', `Reopen ${label(it)}`);
    return a;
  };
  const n = z === 's' ? 4 : z === 'm' ? (w.v === 'tiles' ? 4 : 3) : w.v === 'tiles' ? 12 : 8;
  const body = w.v === 'tiles' ? mk('div', 'nw-tiles c4', ...list.slice(0, n).map(tile)) : col('nw-tight', ...list.slice(0, n).map(rowOf));
  if (z === 's' && w.v === 'tiles') body.className = 'nw-tiles c2';
  put(card, kick('Recently closed'), body, grow(), z === 'l' && btn('w-btn2', 'Reopen the last tab', () => void (!demo && chrome.sessions.restore())));
}
async function draw(card: HTMLElement, w: Widget, ctx: Ctx): Promise<void> {
  if (!(await allowed(NEED)) || !chrome.sessions) {
    card.setAttribute('aria-label', 'Recently closed tabs needs permission');
    return put(card, kick('Recently closed'), s('Chrome needs your OK to show the tabs you closed.'), grow(), btn('w-btn2 primary', 'Allow', () =>
      void chrome.permissions.request({ permissions: NEED }).then((ok) => ok && ctx.redraw(w))));
  }
  if (!hooked) {
    hooked = true;
    chrome.sessions.onChanged.addListener(() => ctx.all().filter((o) => o.type === 'closed').forEach((o) => ctx.redraw(o)));
  }
  paint(card, w, await items());
}
const face: Face = {
  clean: () => ({}),
  draw(card, w, ctx) {
    if (ctx.demo) return paint(card, w, DEMO, true);
    void draw(card, w, ctx);
  },
  removed: () => void chrome.permissions.remove({ permissions: NEED }).catch(() => {}),
  restored: () => void chrome.permissions.request({ permissions: NEED }).catch(() => {}),
};
export default face;
