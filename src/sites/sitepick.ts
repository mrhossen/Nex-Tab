// Popular sites: well-known sites to add with one press, by group or through the search box.
// Loaded only when it opens. Nothing goes online: the list and the drawings ship with Nex Tab.
import '../photos/frame.css';
import './sitepick.css';
import { $, app, listOf, node, saveList, stage, type Where } from '../app';
import { inkOn, MAX_BOOKMARKS, type Bookmark } from '../core/bookmarks';
import { faviconUrl, isRealIcon } from '../core/favicon';
import { GROUPS, type Entry } from './sitelist';

const el = node('div', { className: 'pb sp', hidden: true });
el.innerHTML =
  '<div class="pb-nav surface"><div class="pb-head"><h2>Popular sites</h2><p class="note">Press a site to add it.</p></div><div class="pb-list" id="spList" role="tablist" aria-label="Groups"></div>' +
  '<div class="pb-foot"><p class="note" id="spRoom"></p><button class="pb-btn primary" id="spDone" type="button">Done</button></div></div>' +
  '<div class="pb-main"><div class="pb-bar surface"><input class="sp-q" id="spQ" type="search" maxlength="40" placeholder="Search all sites" aria-label="Search all sites"></div>' +
  '<p class="pb-say" id="spSay" aria-live="polite"></p><div class="pb-grid sp-grid surface" id="spGrid"></div></div>';
stage.append(el);
const nav = $('spList'), grid = $('spGrid'), input = $<HTMLInputElement>('spQ');
// Sites of Bangladesh come first for someone there.
const groups = [...GROUPS];
if (Intl.DateTimeFormat().resolvedOptions().timeZone === 'Asia/Dhaka') groups.unshift(...groups.splice(-1));
let at = 0, where: Where = 'grid', back: HTMLElement | null = null;
/** Bookmarks added since this screen opened. Only these can be taken back here. */
const added = new Set<Bookmark>();

const key = (url: string) => url.replace(/^https?:\/\/(www\.)?|\/$/g, '');
const find = (e: Entry) => listOf(where).find((b) => key(b.url) === e.host);

function tile(e: Entry): HTMLElement {
  const ic = node('span', { className: 'sp-ic' });
  ic.setAttribute('aria-hidden', 'true');
  if (e.si?.includes('.')) ic.append(node('img', { alt: '', className: 'sp-own', src: 'sites/' + e.si }));
  else if (e.si && e.bg) {
    const i = node('i');
    i.style.mask = `url(sites/${e.si}.svg) center/contain no-repeat`;
    ic.style.cssText = `background:${e.bg};color:${inkOn(e.bg)}`;
    ic.append(i);
  } else {
    // No drawing for this site: its own icon if Chrome has it, or a letter.
    ic.textContent = e.name[0];
    const img = node('img', { alt: '', src: faviconUrl('https://' + e.host) });
    void isRealIcon(img).then((real) => real && ic.replaceChildren(img));
  }
  const b = node('button', { type: 'button', className: 'sp-site', title: e.host }, [ic, node('span', { className: 'sp-name', textContent: e.name })]);
  const have = find(e);
  b.setAttribute('aria-pressed', String(!!have));
  b.disabled = !!have && !added.has(have);
  b.addEventListener('click', () => {
    const list = listOf(where), old = find(e);
    if (old) list.splice(list.indexOf(old), 1);
    else if (list.length >= MAX_BOOKMARKS) return say(`${where === 'dock' ? 'The dock' : where === 'grid' ? 'This page' : 'This folder'} has 12 bookmarks already. Remove one to add another.`);
    else {
      const item: Bookmark = { name: e.name, url: 'https://' + e.host };
      if (e.si) item.si = e.si;
      if (e.bg) item.bg = e.bg;
      list.push(item);
      added.add(item);
    }
    saveList(where);
    app.apply();
    draw();
    say(e.name + (old ? ' removed.' : ' added.'));
    grid.querySelector<HTMLElement>(`[title="${e.host}"]`)?.focus();
  });
  return b;
}
const say = (msg: string) => ($('spSay').textContent = msg);

function draw(): void {
  const q = input.value.trim().toLowerCase();
  const sites = q ? GROUPS.flatMap(([, s]) => s).filter((s) => (s.name + ' ' + s.host).toLowerCase().includes(q)) : groups[at][1];
  nav.replaceChildren(...groups.map(([name], i) => {
    const b = node('button', { type: 'button', className: 'pb-item', textContent: name });
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(!q && i === at));
    b.addEventListener('click', () => {
      at = i;
      input.value = '';
      draw();
    });
    return b;
  }));
  grid.replaceChildren(...sites.map(tile));
  say(q ? (sites.length ? `${sites.length} of ${GROUPS.reduce((n, g) => n + g[1].length, 0)} sites` : 'No site matches. Any site can be added with the + button.') : '');
  $('spRoom').textContent = `${listOf(where).length} of ${MAX_BOOKMARKS} ${where === 'dock' ? 'in the dock' : where === 'grid' ? 'on this page' : 'in this folder'}.`;
}
input.addEventListener('input', draw);

function close(): void {
  el.hidden = true;
  delete stage.dataset.pb;
  document.removeEventListener('keydown', esc, true);
  // The settings panel closes behind this screen, so from there the gear takes the focus.
  (back?.isConnected && !back.closest('[inert]') ? back : $('gear')).focus();
}
/** Escape clears the search first, then closes. */
function esc(e: KeyboardEvent): void {
  if (e.key !== 'Escape') return;
  e.stopPropagation();
  e.preventDefault();
  if (!input.value) return close();
  input.value = '';
  draw();
}
$('spDone').addEventListener('click', close);

/** Opens the screen for the bookmarks of this page, or for the dock. */
export function open(to: Where = 'grid'): void {
  where = to;
  back = document.activeElement as HTMLElement | null;
  added.clear();
  input.value = '';
  stage.dataset.pb = '';
  el.hidden = false;
  document.addEventListener('keydown', esc, true);
  draw();
  input.focus();
}
