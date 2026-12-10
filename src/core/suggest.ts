// Suggestions under the search bar: your own links that match what you type, from every page, the dock, Project
// links and the Reading list, and the bar's own tools (= sums, > commands) above them. Nothing leaves the computer.
// Loads on the first key typed in the bar.
import './suggest.css';
import { $, app, flat, node } from '../app';
import { hostOf } from './bookmarks';
import { faviconUrl } from './favicon';
import { openUrl } from './nav';
import { loadAll } from '../later';
import { tools, type Tool } from './tools';

type It = { n: string; u: string; from: string; run?: Tool['run'] };
const MAX = 6;
const input = $<HTMLInputElement>('q');
const list = node('ul', { className: 'sugg surface', id: 'sugg', role: 'listbox', hidden: true });
list.setAttribute('aria-label', 'Your links');
$('partSearch').append(list);
input.setAttribute('role', 'combobox');
input.setAttribute('aria-autocomplete', 'list');
input.setAttribute('aria-controls', 'sugg');
input.setAttribute('aria-expanded', 'false');

/* Links kept by widgets live only in sync storage. Read them now and again each time the bar gets focus. */
let extra: It[] = [];
async function readExtra(): Promise<void> {
  const all = (await loadAll()) ?? {};
  const out: It[] = [];
  for (const [k, v] of Object.entries(all)) {
    const o = v as { name?: unknown; links?: unknown; type?: unknown; d?: { items?: unknown } } | null;
    if (!o || typeof o !== 'object') continue;
    if (k.startsWith('p_') && Array.isArray(o.links)) {
      for (const l of o.links as { n?: unknown; u?: unknown }[]) if (typeof l?.u === 'string') out.push({ n: typeof l.n === 'string' && l.n ? l.n : hostOf(l.u), u: l.u, from: String(o.name ?? 'Project') });
    } else if (k.startsWith('w_') && o.type === 'read' && Array.isArray(o.d?.items)) {
      for (const x of o.d.items as { n?: unknown; u?: unknown; r?: unknown }[]) if (typeof x?.u === 'string' && !x.r) out.push({ n: typeof x.n === 'string' && x.n ? x.n : hostOf(x.u), u: x.u, from: 'Reading list' });
    }
  }
  extra = out;
}
void readExtra().then(() => input.value && update(input.value));
input.addEventListener('focus', () => void readExtra().then(() => input.value && document.activeElement === input && update(input.value)));

function every(): It[] {
  const many = app.pages.length > 1, out: It[] = [];
  for (const p of app.pages) for (const b of flat(app.sets[p.n].items)) out.push({ n: b.name, u: b.url, from: many ? app.sets[p.n].name : '' });
  if (app.s.dock) for (const b of flat(app.dock)) out.push({ n: b.name, u: b.url, from: 'Dock' });
  return [...out, ...extra];
}

/** The best matches for a query: names and sites that start with it first, then any that contain it. */
export function rank(items: It[], raw: string): It[] {
  const q = raw.trim().toLowerCase();
  if (!q) return [];
  const seen = new Set<string>(), scored: [number, It][] = [];
  for (const it of items) {
    if (seen.has(it.u)) continue;
    const n = it.n.toLowerCase(), h = hostOf(it.u).toLowerCase();
    const sc = n.startsWith(q) || h.startsWith(q) ? 4 : n.split(/[\s\-_.]+/).some((w) => w.startsWith(q)) ? 3 : n.includes(q) || h.includes(q) ? 2 : it.u.toLowerCase().includes(q) ? 1 : 0;
    if (!sc) continue;
    seen.add(it.u);
    scored.push([sc, it]);
  }
  return scored.sort((a, b) => b[0] - a[0]).slice(0, MAX).map(([, it]) => it);
}

let shown: It[] = [], at = -1;
function mark(i: number): void {
  at = i;
  [...list.children].forEach((li, j) => li.setAttribute('aria-selected', String(j === i)));
  if (i >= 0) input.setAttribute('aria-activedescendant', 'sugg-' + i);
  else input.removeAttribute('aria-activedescendant');
}
export function close(): void {
  list.hidden = true;
  input.setAttribute('aria-expanded', 'false');
  mark(-1);
}
/** True when the first row is a tool that Enter runs without picking it first (= sums and > commands). */
let auto = false;
export function update(q: string): void {
  const t = tools(q);
  auto = t.auto && !!t.list.length;
  const links = !q.trim().startsWith('>') && app.s.suggest && (app.s.bookmarks || app.s.dock || extra.length) ? rank(every(), q) : [];
  shown = [...t.list.map((x) => ({ n: x.n, u: '', from: x.m, run: x.run })), ...links].slice(0, MAX);
  list.replaceChildren(...shown.map((it, i) => {
    const li = node('li', { id: 'sugg-' + i, className: 'sugg-it' + (it.run ? ' sugg-tool' : '') }, [
      it.run ? node('span', { className: 'sugg-ic', textContent: it.n[0] }) : node('img', { src: faviconUrl(it.u, 32), alt: '', width: 16, height: 16 }),
      node('span', { className: 'sugg-n', textContent: it.run ? it.n.slice(2) : it.n }),
      node('span', { className: 'sugg-m', textContent: it.run ? it.from : hostOf(it.u) + (it.from ? ' · ' + it.from : '') }),
    ]);
    li.setAttribute('role', 'option');
    li.addEventListener('pointerdown', (e) => e.preventDefault());
    li.addEventListener('click', (e) => go(i, e));
    li.addEventListener('pointermove', () => at !== i && mark(i));
    return li;
  }));
  list.hidden = !shown.length;
  // Under the bar, whatever size the page gives it. Outside the bar, so its glass does not hold the list.
  list.style.top = $('bar').offsetTop + $('bar').offsetHeight + 8 + 'px';
  input.setAttribute('aria-expanded', String(!!shown.length));
  mark(auto ? 0 : -1);
}
function go(i: number, e: KeyboardEvent | MouseEvent): void {
  const it = shown[i];
  if (!it) return;
  close();
  if (it.run) {
    // A command clears the bar; an answer stays in it.
    if (it.n.startsWith('>')) $<HTMLInputElement>('q').value = '';
    return it.run();
  }
  openUrl(it.u, app.s.openIn === 'new' || e.metaKey || e.ctrlKey || e.altKey);
}
/** Arrow keys move through the list, Enter opens the one picked, Esc closes it. True when the key was used here. */
export function key(e: KeyboardEvent): boolean {
  if (list.hidden || e.isComposing) return false;
  const n = shown.length;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') mark(e.key === 'ArrowDown' ? (at + 1) % n : at <= 0 ? n - 1 : at - 1);
  else if (e.key === 'Enter' && at >= 0) go(at, e);
  else if (e.key === 'Escape') close();
  else return false;
  e.preventDefault();
  return true;
}
input.addEventListener('blur', () => setTimeout(close, 120));
