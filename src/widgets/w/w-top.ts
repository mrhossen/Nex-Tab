// Most visited: up to 12 sites Chrome lists as your most visited, with Chrome's own icons. Hide any site on the edit
// page. It needs the topSites permission, asked for when the widget is added and given back when it is removed.
// This is separate from your bookmarks, which stay hand-picked.
import './more.css';
import { btn, col, grow, kick, mk, put, s, str, type Ctx, type Face, type Widget } from '../kit';
import { PERMS } from '../types';
import { allowed, hostOf, siteIcon, siteLink } from './site';

const NEED = PERMS.top;
type D = { hide: string[] };
type Site = { url: string; title: string };
const DEMO: Site[] = ['github.com', 'mail.google.com', 'youtube.com', 'figma.com', 'notion.so', 'wikipedia.org', 'news.ycombinator.com', 'developer.chrome.com'].map((h) => ({ url: `https://${h}/`, title: h }));
const name = (x: Site) => x.title || hostOf(x.url);
const short = (x: Site) => hostOf(x.url).replace(/^www\./, '').replace(/\.[a-z]+$/, '');
async function sites(d: D): Promise<Site[]> {
  return (await chrome.topSites.get()).filter((x) => !d.hide.includes(x.url)).slice(0, 12);
}
function paint(card: HTMLElement, w: Widget, list: Site[]): void {
  const z = card.dataset.z;
  card.setAttribute('aria-label', `Most visited, ${list.length} sites`);
  if (!list.length) return put(card, kick('Most visited'), s('Sites you visit often show here.'));
  const tile = (x: Site, label = true) => siteLink(x.url, name(x), 'nw-tile', siteIcon(x.url, name(x), ' lg'), label && mk('span', 'nw-el', short(x)));
  const line = (x: Site) => siteLink(x.url, name(x), 'nw-link', siteIcon(x.url, name(x)), mk('span', 'nw-el nw-grow', name(x)), mk('small', 'nw-el', hostOf(x.url).replace(/^www\./, '')));
  if (z === 'p') return put(card, mk('div', 'nw-tiles row', ...list.slice(0, 6).map((x) => tile(x, false))));
  if (w.v === 'list') return put(card, kick('Most visited'), col('nw-tight', ...list.slice(0, z === 's' ? 4 : z === 'm' ? 3 : 9).map(line)));
  put(card, z === 'l' && kick('Most visited'), mk('div', 'nw-tiles ' + (z === 's' ? 'c2' : 'c4'), ...list.slice(0, z === 's' ? 4 : z === 'm' ? 8 : 12).map((x) => tile(x))), grow());
}
async function ask(card: HTMLElement, w: Widget, ctx: Ctx): Promise<boolean> {
  if ((await allowed(NEED)) && chrome.topSites) return true;
  card.setAttribute('aria-label', 'Most visited needs permission');
  put(card, kick('Most visited'), card.dataset.z !== 'p' && s('Chrome needs your OK to list the sites you visit most.'), grow(), btn('w-btn2 primary', 'Allow', () =>
    void chrome.permissions.request({ permissions: NEED }).then((ok) => ok && ctx.redraw(w))));
  return false;
}
const face: Face = {
  clean: (d) => ({ hide: (Array.isArray(d.hide) ? d.hide : []).map((u) => str(u, 300)).filter(Boolean).slice(-40) }),
  draw(card, w, ctx) {
    if (ctx.demo) return paint(card, w, DEMO);
    void ask(card, w, ctx).then(async (ok) => ok && paint(card, w, await sites(w.d as D)));
  },
  edit(box, w, ctx) {
    const d = w.d as D, again = () => (ctx.save(w), ctx.redraw(w), ctx.edit(w));
    const list = mk('ul', 'w-list');
    put(box, kick('Sites'), list, d.hide.length > 0 && btn('w-link', `Show ${d.hide.length} hidden again`, () => ((d.hide = []), again())),
      s('Hidden sites stay hidden on every computer you sync with. Your bookmarks are not changed.'));
    void allowed(NEED).then(async (ok) => {
      if (!ok || !chrome.topSites) return put(list, mk('li', 'nw-s', 'Allow the widget first.'));
      for (const x of await sites(d)) list.append(mk('li', 'w-item', siteIcon(x.url, name(x)), mk('span', 'nw-grow nw-el', name(x)), btn('w-link', 'Hide', () => (d.hide.push(x.url), again()), `Hide ${name(x)}`)));
    });
  },
  removed: () => void chrome.permissions.remove({ permissions: NEED }).catch(() => {}),
  restored: () => void chrome.permissions.request({ permissions: NEED }).catch(() => {}),
};
export default face;
