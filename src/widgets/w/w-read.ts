// Reading list: links you paste to read later. Tick one off once read; read links clear after a week. Up to 40,
// saved and synced with the widget. A new tab cannot see the page you were on, so links come from pasting.
import './more.css';
import { webAddress } from '../../core/classify';
import { arr, btn, check, col, field, grow, kick, mk, onEnter, put, row, s, str, type Face } from '../kit';
import { hostOf, siteIcon, siteLink } from './site';

type It = { u: string; n: string; at: number; r: number };
type D = { items: It[] };
const MAX = 40, BYTES = 7000, WEEK = 7 * 864e5;
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
/** The site and the page's path, such as example.com/blog/a-post. */
export function titleOf(u: string): string {
  try {
    const x = new URL(u), path = decodeURIComponent(x.pathname).replace(/\/$/, '').replace(/\.[a-z]{2,5}$/i, '');
    return (x.hostname.replace(/^www\./, '') + path).slice(0, 60);
  } catch {
    return u.slice(0, 60);
  }
}
export function add(d: D, raw: string): string {
  const u = webAddress(raw.trim());
  if (!u) return 'That is not a web address.';
  if (d.items.some((x) => x.u === u)) return 'That link is already on the list.';
  if (d.items.length >= MAX) return `${MAX} links is the limit. Tick some off as read.`;
  const next = [{ u: u.slice(0, 600), n: '', at: Date.now(), r: 0 }, ...d.items];
  if (new Blob([JSON.stringify(next)]).size > BYTES) return 'The list is full. Tick some off as read, or use shorter links.';
  d.items = next;
  return '';
}
const face: Face = {
  clean: (d) => ({
    items: arr(d.items).filter((x) => typeof x.u === 'string' && /^https?:\/\//.test(x.u)).map((x) => ({ u: str(x.u, 600), n: str(x.n, 60), at: num(x.at), r: num(x.r) }))
      .filter((x) => !x.r || Date.now() - x.r < WEEK).slice(0, MAX),
  }),
  paste(w, text) {
    return !add(w.d as D, text);
  },
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, open = d.items.filter((x) => !x.r), done = d.items.filter((x) => x.r);
    const tick = (x: It) => check(!!x.r, (on) => {
      x.r = on ? Date.now() : 0;
      ctx.save(w);
      ctx.redraw(w);
    }, `Read ${x.n || titleOf(x.u)}`);
    card.setAttribute('aria-label', `Reading list, ${open.length} to read. Paste a link here to add it.`);
    if (!d.items.length) return put(card, kick('Reading list'), s('Copy a link, click this card and paste it. Or add one under Edit.'), grow(), btn('w-btn2', 'Add a link', () => ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus()));
    const line = (x: It) => row('nw-rl' + (x.r ? ' done' : ''), tick(x), siteLink(x.u, x.n, 'nw-el nw-grow nw-rl-a', x.n || titleOf(x.u)));
    const cardOf = (x: It) => siteLink(x.u, x.n, 'nw-rc' + (x.r ? ' done' : ''), siteIcon(x.u, x.n || hostOf(x.u)), col('nw-grow nw-tight', mk('span', 'nw-el nw-t', x.n || titleOf(x.u)), mk('small', 'nw-el', hostOf(x.u).replace(/^www\./, ''))));
    const head = row('', kick('Reading list'), grow(), z !== 's' && s(open.length ? `${open.length} to read` : 'All read'));
    const n = z === 's' ? 4 : z === 'm' ? 3 : 8, list = [...open, ...done].slice(0, n);
    if (w.v === 'cards') return put(card, head, mk('div', 'nw-rcs' + (z === 's' ? '' : ' two'), ...list.slice(0, z === 's' ? 2 : z === 'm' ? 4 : 8).map(cardOf)));
    put(card, head, col('nw-tight', ...list.map(line)), grow(), z === 'l' && s('Paste a link on this card to add it. Read links clear after a week.'));
  },
  edit(box, w, ctx) {
    const d = w.d as D, err = mk('p', 'nw-s'), f = field({ placeholder: 'Paste a link', maxLength: 600 }, 'Link');
    const again = (sel = '.w-field') => (ctx.save(w), ctx.redraw(w), ctx.edit(w)?.querySelector<HTMLElement>(sel)?.focus());
    const go = () => {
      const e = add(d, f.value);
      if (e) return (err.textContent = e), f.focus();
      again();
    };
    onEnter(f, go);
    const list = mk('ul', 'w-list');
    d.items.forEach((x, i) => {
      const nm = field({ value: x.n || titleOf(x.u), maxLength: 60 }, `Name for ${titleOf(x.u)}`);
      nm.addEventListener('change', () => ((x.n = nm.value.trim() === titleOf(x.u) ? '' : nm.value.trim()), ctx.save(w), ctx.redraw(w)));
      const del = btn('w-x', '×', () => (d.items.splice(i, 1), again()), `Delete ${x.n || titleOf(x.u)}`);
      list.append(mk('li', 'w-item', siteIcon(x.u, x.n), nm, del));
    });
    put(box, f, row('', btn('w-btn2 primary', 'Add', go), err), d.items.length > 0 && list, s(`Up to ${MAX} links. Rename one by typing over its name.`));
  },
};
export default face;
