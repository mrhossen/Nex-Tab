// The page at first paint: the search bar, the bookmark tiles and the keys that drive them.
// Everything else (settings panel, editor, photo, widgets) loads only when it is first used.
import './styles/core.css';
import { $, app, bookmarks, flat, freeOf, isField, listOf, moveItem, node, photoNow, stage, type Where } from './app';
import { hostOf, hueOf, inkOn, MAX_BOOKMARKS, siteSearchUrl, type Bookmark, styleTileIcon } from './core/bookmarks';
import type { Hit } from './core/classify';
import { faviconUrl, isRealIcon } from './core/favicon';
import { go, openUrl } from './core/nav';
import { paintStage, SETS_CACHE } from './core/paint';
import { greeting } from './core/settings';
import { cache } from './core/store';
import { loadDock, loadEditor, loadFolder, loadKeys, loadMenu, loadPages, loadPanel, loadPhoto, loadSuggest } from './lazy';

const input = $<HTMLInputElement>('q');
const result = $('result');
const tiles = $<HTMLUListElement>('tiles');
const addBtn = $<HTMLButtonElement>('addBtn');
const gear = $<HTMLButtonElement>('gear');

/* ---------- Focus: the one real unknown ----------
   Chrome gives keyboard focus to its own address bar on a new tab. With the experimental setting on,
   the page reloads itself once through chrome.tabs, which hands focus to the page. */
const params = new URLSearchParams(location.search);
// Not when the person comes Back to this page: that would send them forward again, so Back could never leave.
const back = (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'back_forward';
if (app.s.focusBar && app.s.search && !params.has('f') && !back) {
  chrome.tabs.getCurrent((tab) => {
    if (tab?.id !== undefined) chrome.tabs.update(tab.id, { url: chrome.runtime.getURL('newtab.html?f=1') });
  });
}

/* ---------- Bookmarks ---------- */
const tileHref = (b: Bookmark) => b.url;
function renderBookmarks(): void {
  const list = bookmarks();
  const s = app.s;
  tiles.dataset.shape = s.bmShape;
  tiles.dataset.size = s.bmSize;
  tiles.dataset.cols = s.bmCols;
  tiles.dataset.fill = s.bmFill;
  tiles.dataset.labels = s.bmLabels ? 'on' : 'off';
  tiles.replaceChildren(...list.map((b, i) => makeTile(b, i, 'grid')));
  const full = list.length >= MAX_BOOKMARKS;
  addBtn.disabled = full;
  addBtn.title = full ? '12 bookmarks is the limit. Remove one to add another.' : 'Add bookmark';
  tiles.hidden = !s.bookmarks || list.length === 0;
  $('bmEmpty').hidden = !s.bookmarks || list.length > 0;
  addBtn.hidden = !s.bookmarks;
  loadOwnIcons();
}
/** Number keys open the grid, or the dock when the grid is off. */
export const numTarget = (): Where | '' => (app.s.bookmarks ? 'grid' : app.s.dock ? 'dock' : '');
/** One bookmark tile. The grid and the dock share it, so a dock icon is a bookmark tile. */
function makeTile(b: Bookmark, i: number, where: Where): HTMLLIElement {
  const s = app.s;
  const li = node('li', { className: 'tile-wrap' });
  li.dataset.i = String(i);
  if (b.fd) return folderTile(li, b, where);
  const a = node('a', { className: 'tile', href: tileHref(b), title: hostOf(b.url) + (b.key ? ` · shortcut ${b.key}` : '') });
  if (s.openIn === 'new') a.target = '_blank';
  a.draggable = true;
  const icon = node('span', { className: 'tile-icon surface' }, [
    node('span', { className: 'tile-letter', textContent: (b.name.trim()[0] || '?').toUpperCase() }),
  ]);
  icon.style.setProperty('--hue', String(hueOf(hostOf(b.url))));
  styleTileIcon(icon, b);
  if (b.ic && ownIcons[b.ic]) addOwnIcon(icon, ownIcons[b.ic]);
  else if (b.si?.includes('.')) addOwnIcon(icon, 'sites/' + b.si);
  else if (b.si) addSiteIcon(icon, b.si);
  else if (s.bmIcon === 'site') addIcon(icon, b.url);
  a.append(icon, node('span', { className: 'tile-name', textContent: b.name }));
  const edit = node('button', { type: 'button', className: 'tile-edit surface' });
  edit.setAttribute('aria-label', `Edit ${b.name}`);
  edit.innerHTML =
    '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><circle cx="2" cy="6" r="1.2"/><circle cx="6" cy="6" r="1.2"/><circle cx="10" cy="6" r="1.2"/></svg>';
  edit.addEventListener('click', () => void loadEditor().then((m) => m.openEditor(i, undefined, where)));
  li.append(a, edit);
  return withNum(li, i, where);
}
function withNum(li: HTMLLIElement, i: number, where: Where): HTMLLIElement {
  if (app.s.numKeys && i < 9 && numTarget() === where) {
    const num = node('span', { className: 'tile-num', textContent: String(i + 1) });
    num.setAttribute('aria-hidden', 'true');
    li.append(num);
  }
  return li;
}
/** A folder: up to four small icons of what it holds. A press opens it. */
const openFolder = (fd: string) => void loadFolder().then((m) => m.open(fd));
function folderTile(li: HTMLLIElement, b: Bookmark, where: Where): HTMLLIElement {
  const fd = b.fd as string, items = app.folders[fd] ?? [];
  const btn = node('button', { type: 'button', className: 'tile tile-folder', title: `${b.name} · ${items.length} ${items.length === 1 ? 'bookmark' : 'bookmarks'}` });
  btn.draggable = true;
  btn.setAttribute('aria-haspopup', 'dialog');
  const icon = node('span', { className: 'tile-icon surface fold' }, items.slice(0, 4).map(mini));
  btn.append(icon, node('span', { className: 'tile-name', textContent: b.name }));
  btn.addEventListener('click', () => openFolder(fd));
  li.dataset.fd = fd;
  li.append(btn);
  return withNum(li, Number(li.dataset.i), where);
}
function mini(b: Bookmark): HTMLElement {
  const m = node('i', { textContent: (b.name.trim()[0] || '?').toUpperCase() });
  m.style.setProperty('--hue', String(hueOf(hostOf(b.url))));
  if (b.bg) {
    m.style.background = b.bg;
    m.style.color = inkOn(b.bg);
  }
  const src = b.ic && ownIcons[b.ic] ? ownIcons[b.ic] : b.si?.includes('.') ? 'sites/' + b.si : '';
  if (src || b.si) {
    const el = node(src ? 'img' : 'span', { className: 'mini-pic', alt: '', draggable: false });
    const file = src || `sites/${b.si}.svg`, letter = m.textContent;
    if (src) (el as HTMLImageElement).src = src;
    else el.style.mask = `url(${file}) center/contain no-repeat`;
    m.replaceChildren(el);
    // A file that is no longer shipped gives the letter back.
    node('img', { src: file }).onerror = () => (m.textContent = letter);
  } else if (app.s.bmIcon === 'site') {
    const img = node('img', { className: 'mini-pic', alt: '', draggable: false, src: faviconUrl(b.url) });
    img.hidden = true;
    m.append(img);
    void isRealIcon(img).then((real) => {
      if (!real) return img.remove();
      img.hidden = false;
      if (m.firstChild?.nodeType === Node.TEXT_NODE) m.firstChild.remove();
    });
  }
  return m;
}
app.tile = makeTile;

/* Icons uploaded on this device. They load once, after the first frame, and the tiles redraw. */
const ownIcons: Record<string, string> = {};
const asked = new Set<string>();
function loadOwnIcons(): void {
  const ids = flat([...app.sets.flatMap((set) => set.items), ...app.dock]).map((b) => b.ic).filter((id): id is string => !!id && !asked.has(id));
  if (!ids.length) return;
  ids.forEach((id) => asked.add(id));
  void import('./later').then((m) => m.getIcons(ids)).then((got) => {
    if (!Object.keys(got).length) return;
    Object.assign(ownIcons, got);
    apply();
  });
}
/** Icons changed in another tab on this device. */
function iconsChanged(ids: string[]): void {
  ids.forEach((id) => {
    asked.delete(id);
    delete ownIcons[id];
  });
  apply();
  loadOwnIcons();
}
function addOwnIcon(icon: HTMLElement, src: string): void {
  icon.classList.add('has-fav', 'has-own');
  const img = node('img', { className: 'tile-own', alt: '', draggable: false, src });
  // A site's logo that is no longer shipped gives the letter back.
  img.onerror = () => {
    img.remove();
    icon.classList.remove('has-fav', 'has-own');
  };
  icon.append(img);
}

/** A ready-made icon: a one-color drawing from sites/, shown in the tile's text color. */
function addSiteIcon(icon: HTMLElement, si: string): void {
  const src = `sites/${si}.svg`;
  const el = node('span', { className: 'tile-fav tile-si' });
  el.style.mask = `url(${src}) center/contain no-repeat`;
  icon.prepend(el);
  // A drawing that is no longer shipped gives the letter back.
  node('img', { src }).onerror = () => el.remove();
}

function addIcon(icon: HTMLElement, url: string): void {
  const img = node('img', { className: 'tile-fav', alt: '', draggable: false, src: faviconUrl(url) });
  img.dataset.pending = '';
  icon.classList.add('has-fav');
  icon.append(img);
  void isRealIcon(img).then((real) => {
    if (real) delete img.dataset.pending;
    else {
      img.remove();
      icon.classList.remove('has-fav');
    }
  });
}

/** Drag a tile to a new spot, in its own list or across to the dock. Dropped on the middle of another tile, the two
 *  make a folder, or it goes into that folder. Alt with the arrow keys moves it too. */
const wrapOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('.tile-wrap') : null);
function intoOf(e: DragEvent, li: HTMLElement | null, where: Where): boolean {
  const d = app.drag, icon = li?.querySelector('.tile-icon');
  if (!d || !icon || where.startsWith('f:') || listOf(d.w)[d.i]?.fd || (d.w === where && Number(li?.dataset.i) === d.i)) return false;
  const r = icon.getBoundingClientRect(), dx = Math.abs(e.clientX - (r.left + r.width / 2)), dy = Math.abs(e.clientY - (r.top + r.height / 2));
  return dx < r.width * 0.32 && dy < r.height * 0.32;
}
function bindList(ul: HTMLElement, where: Where): void {
  const clear = () => document.querySelectorAll('.dragging, .drop-before, .drop-into').forEach((x) => x.classList.remove('dragging', 'drop-before', 'drop-into'));
  ul.addEventListener('dragstart', (e) => {
    const li = wrapOf(e.target);
    if (!li) return;
    app.drag = { w: where, i: Number(li.dataset.i) };
    li.classList.add('dragging');
    e.dataTransfer?.setData('text/x-nexchrome', String(app.drag.i));
  });
  ul.addEventListener('dragover', (e) => {
    if (!app.drag) return;
    e.preventDefault();
    const li = wrapOf(e.target), into = intoOf(e, li, where);
    ul.querySelectorAll('.drop-before, .drop-into').forEach((x) => x !== li && x.classList.remove('drop-before', 'drop-into'));
    li?.classList.toggle('drop-into', into);
    li?.classList.toggle('drop-before', !into);
  });
  ul.addEventListener('drop', (e) => {
    const d = app.drag, li = wrapOf(e.target);
    if (!d) return;
    e.preventDefault();
    e.stopPropagation();
    if (li && intoOf(e, li, where)) void loadFolder().then((m) => m.combine(d, where, Number(li.dataset.i)));
    else moveItem(d.w, d.i, where, li ? Number(li.dataset.i) : -1);
    clear();
  });
  ul.addEventListener('dragend', () => {
    app.drag = null;
    clear();
  });
  // Right-click (or the menu key) on a tile: open, edit, copy, remove; for a folder, open all or ungroup.
  ul.addEventListener('contextmenu', (e) => {
    const li = wrapOf(e.target);
    if (!li) return;
    e.preventDefault();
    void loadMenu().then((m) => m.open(li, where, e));
  });
  ul.addEventListener('keydown', (e) => {
    const li = wrapOf(e.target);
    if (!li || !e.altKey || !(e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    e.preventDefault();
    e.stopPropagation();
    const from = Number(li.dataset.i), to = Math.max(0, Math.min(from + (e.key === 'ArrowRight' ? 1 : -1), listOf(where).length - 1));
    moveItem(where, from, where, to);
    setTimeout(() => ul.querySelectorAll<HTMLElement>('.tile')[to]?.focus());
  });
}
bindList(tiles, 'grid');
app.bindList = bindList;

/* ---------- Search bar ---------- */
/** The bookmark that owns a shortcut, on any page. Shortcuts are unique across all pages. */
const keyOwner = (key: string): Bookmark | null => {
  for (const p of app.pages) for (const b of flat(app.sets[p.n].items)) if (b.key === key) return b;
  if (app.s.dock) for (const b of flat(app.dock)) if (b.key === key) return b;
  return null;
};
/* What the bar holds: an address or a search. Its code comes just after the first frame. */
let cls: typeof import('./later') | null = null;
const loadCls = () => import('./later').then((m) => (cls = m));
/** Site shortcuts: a bookmark's shortcut as the first word searches that site; alone it opens the site. */
function resolve(raw: string): Hit | null {
  const m = /^(\S+)(?:\s+([\s\S]+))?$/.exec(raw.trim());
  const b = m && (app.s.bookmarks || app.s.dock) ? keyOwner(m[1].toLowerCase()) : null;
  if (!m || !b) return cls ? cls.classify(raw) : null;
  if (!m[2]) return { kind: 'address', url: b.url };
  const text = m[2].trim();
  return { kind: 'site', name: b.name, host: hostOf(b.url), text, url: siteSearchUrl(b.url, text) ?? '' };
}
const bold = (text: string) => node('strong', { textContent: text });
function refreshBar(): void {
  const hit = resolve(input.value);
  const address = hit?.kind === 'address';
  // SVG elements have no hidden property, so set the attribute.
  $('icon-globe').toggleAttribute('hidden', !address);
  $('icon-search').toggleAttribute('hidden', address);
  $('keyhint').textContent = hit ? '↵' : '/';
  if (hit?.kind === 'site') {
    result.replaceChildren(...(hit.url ? ['Search ', bold(hit.name), ' for ', bold(`“${hit.text}”`)] : ['Search ', bold(hit.host), ' for ', bold(`“${hit.text}”`)]));
  } else result.replaceChildren();
}
/* Your own links that match, in a list under the bar. Its code loads on the first key typed. */
let sug: Awaited<ReturnType<typeof loadSuggest>> | null = null;
input.addEventListener('input', () => {
  if (!cls) void loadCls().then(refreshBar);
  refreshBar();
  // The list also carries the bar's own tools: = and a sum, > and a command.
  if (app.s.suggest || sug || /^\s*[=>\d]/.test(input.value)) void loadSuggest().then((m) => (sug = m).update(input.value));
});
$('bar').addEventListener('submit', (e) => e.preventDefault());
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
input.addEventListener('keydown', (e) => {
  if (sug?.key(e)) return;
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault();
    const tab = app.s.openIn === 'new' || (isMac ? e.metaKey : e.altKey);
    // > and = belong to the bar's tools: with nothing to run, Enter does nothing rather than search for them.
    if (/^\s*[>=]/.test(input.value)) return;
    void loadCls().then(() => {
      const hit = resolve(input.value);
      if (hit) go(hit, tab);
    });
  } else if (e.key === 'Escape' && input.value) {
    e.stopPropagation();
    input.value = '';
    refreshBar();
  }
});

/* ---------- Welcome line ----------
   Worked out when the page opens and when the tab comes back into view. No timer runs. */
function renderGreeting(): void {
  const el = $('greet');
  el.hidden = !app.s.greet;
  if (app.s.greet) el.textContent = greeting(new Date().getHours(), app.s.name);
}
document.addEventListener('visibilitychange', () => !document.hidden && renderGreeting());

/* ---------- Apply settings ---------- */
let lastSetsJson = '';
function apply(): void {
  const s = app.s;
  paintStage(stage, s, photoNow(), freeOf(s.set));
  renderBookmarks();
  if (s.dock || document.getElementById('dockZone')) void loadDock().then((m) => m.render());
  // The page bar comes with its own file, once there are two pages.
  if (app.pages.length > 1 || document.getElementById('pageRail')) void loadPages().then((m) => m.render());
  $('empty').hidden = s.search || s.bookmarks;
  // The greeting and the bookmarks can sit on a card, the same surface a widget uses.
  for (const [id, on] of [['partGreet', s.cardGreet], ['partBm', s.cardBm]] as const) {
    $(id).toggleAttribute('data-card', on);
    $(id).classList.toggle('surface', on);
  }
  renderGreeting();
  // The wallpaper code loads only with Glass on Photo. It also fetches the photo of the day when that is on.
  if (s.theme === 'glass' && s.bg === 'photo') void loadPhoto().then((m) => m.showPhoto());
  else {
    stage.style.removeProperty('--photo');
    document.getElementById('credit')?.remove();
  }
  zen.wake();
  const json = JSON.stringify(app.sets);
  if (json !== lastSetsJson) cache(SETS_CACHE, app.sets);
  lastSetsJson = json;
  for (const fn of app.listeners) fn();
}
app.apply = apply;
// A dark mode photo follows Chrome's light and dark mode while the page is open.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => app.s.wpDark >= 0 && apply());

/* ---------- Zen mode: after a few idle seconds only the background is left ---------- */
const zen = {
  timer: 0 as ReturnType<typeof setTimeout> | 0,
  wake(): void {
    delete stage.dataset.zen;
    clearTimeout(zen.timer);
    if (app.s.zen) zen.timer = setTimeout(zen.rest, 3500);
  },
  rest(): void {
    if (!app.s.zen) return;
    const busy = document.querySelector('.panel.open, dialog[open]') || (document.activeElement === input && input.value) || $('widgets').contains(document.activeElement);
    if (busy) zen.timer = setTimeout(zen.rest, 3500);
    else stage.dataset.zen = 'idle';
  },
};
for (const type of ['pointermove', 'pointerdown', 'keydown', 'focusin', 'input']) {
  document.addEventListener(type, () => app.s.zen && zen.wake(), { passive: true });
}

/* ---------- Page keys ---------- */
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]')) return;
  const typing = isField(e.target);
  const panelOpen = !!document.querySelector('.panel.open');
  if (app.s.search && ((e.key === '/' && !typing) || (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)))) {
    e.preventDefault();
    input.focus();
    input.select();
    return;
  }
  if (e.key === '?' && !typing && !panelOpen) return void loadKeys().then((m) => m.show());
  // Page keys work only outside fields and with no modifier, so they never fight typing or Chrome's shortcuts.
  const where = numTarget();
  if (typing || panelOpen || e.metaKey || e.ctrlKey || e.altKey || !where) return;
  const list = listOf(where);
  if (e.key === 'Shift' && app.s.numKeys) stage.dataset.hints = '';
  else if (app.s.numKeys && /^[1-9]$/.test(e.key) && list[Number(e.key) - 1]) {
    e.preventDefault();
    const tile = (where === 'dock' ? $('dockList') : tiles)?.children[Number(e.key) - 1]?.querySelector('.tile');
    tile?.classList.add('pressed');
    setTimeout(() => tile?.classList.remove('pressed'), 220);
    const b = list[Number(e.key) - 1];
    if (b.fd) openFolder(b.fd);
    else openUrl(b.url, app.s.openIn === 'new');
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key === 'Shift') delete stage.dataset.hints;
});
addEventListener('blur', () => delete stage.dataset.hints);

/* Cover: bookmarks and widgets turn into plain shapes, for sharing the screen. Only this computer remembers it. */
const coverBtn = $('coverBtn');
const showCover = () => {
  const on = 'cover' in stage.dataset;
  coverBtn.setAttribute('aria-pressed', String(on));
  coverBtn.setAttribute('aria-label', on ? 'Show the page' : 'Cover the page');
  coverBtn.title = on ? 'Show the page again' : 'Cover the page, for screen sharing';
};
coverBtn.addEventListener('click', () => {
  const on = stage.toggleAttribute('data-cover');
  if (on) localStorage.setItem('nx-cover', '1');
  else localStorage.removeItem('nx-cover');
  showCover();
});
showCover();

addBtn.addEventListener('click', () => void loadEditor().then((m) => m.openEditor(-1)));
gear.addEventListener('click', () => void loadPanel().then((m) => m.togglePanel()));
$('emptyOpen').addEventListener('click', () =>
  void loadPanel().then((m) => m.togglePanel(true, 'home')),
);

/* ---------- Start ---------- */
apply();
refreshBar();
if (params.has('f') && app.s.search) input.focus();

/* Reading sync storage, following other tabs and devices, paste to add: after the first frame. */
void loadCls().then((m) => m.onIconChange(iconsChanged));
