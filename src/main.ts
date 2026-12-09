// The page at first paint: the search bar, the bookmark tiles and the keys that drive them.
// Everything else (settings panel, editor, photo, widgets) loads only when it is first used.
import './styles/core.css';
import { $, app, BASE_CACHE, bookmarks, cacheOpen, DOCK_CACHE, effOf, FREE_CACHE, freeOf, isField, listOf, moveItem, node, PAGES_CACHE, photoNow, stage, type Where } from './app';
import { cleanItems, hostOf, hueOf, MAX_BOOKMARKS, readSets, siteSearchUrl, type Bookmark, styleTileIcon } from './core/bookmarks';
import { classify, webAddress, type Hit } from './core/classify';
import { faviconUrl, isRealIcon } from './core/favicon';
import { getIcons, onIconChange } from './core/icons';
import { go, openUrl } from './core/nav';
import { cleanLayout } from './core/layout';
import { readPages } from './core/pages';
import { paintStage, SETS_CACHE } from './core/paint';
import { greeting, readSettings } from './core/settings';
import { cache, drop, loadAll, onRemoteChange, stable } from './core/store';
import { loadDock, loadEditor, loadPages, loadPanel, loadPhoto, loadStart, loadSuggest, loadWidgets } from './lazy';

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
  if (s.numKeys && i < 9 && numTarget() === where) {
    const num = node('span', { className: 'tile-num', textContent: String(i + 1) });
    num.setAttribute('aria-hidden', 'true');
    li.append(num);
  }
  return li;
}
app.tile = makeTile;

/* Icons uploaded on this device. They load once, after the first frame, and the tiles redraw. */
const ownIcons: Record<string, string> = {};
const asked = new Set<string>();
function loadOwnIcons(): void {
  const ids = [...app.sets.flatMap((set) => set.items), ...app.dock].map((b) => b.ic).filter((id): id is string => !!id && !asked.has(id));
  if (!ids.length) return;
  ids.forEach((id) => asked.add(id));
  void getIcons(ids).then((got) => {
    if (!Object.keys(got).length) return;
    Object.assign(ownIcons, got);
    apply();
  });
}
onIconChange((ids) => {
  ids.forEach((id) => {
    asked.delete(id);
    delete ownIcons[id];
  });
  apply();
  loadOwnIcons();
});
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

/** Drag a tile to a new spot, in its own list or across to the dock. Alt with the arrow keys moves it too. */
const wrapOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('.tile-wrap') : null);
function bindList(ul: HTMLElement, where: Where): void {
  const clear = () => document.querySelectorAll('.dragging, .drop-before').forEach((x) => x.classList.remove('dragging', 'drop-before'));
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
    const li = wrapOf(e.target);
    ul.querySelectorAll('.drop-before').forEach((x) => x !== li && x.classList.remove('drop-before'));
    li?.classList.add('drop-before');
  });
  ul.addEventListener('drop', (e) => {
    const d = app.drag, li = wrapOf(e.target);
    if (!d) return;
    e.preventDefault();
    moveItem(d.w, d.i, where, li ? Number(li.dataset.i) : -1);
    clear();
  });
  ul.addEventListener('dragend', () => {
    app.drag = null;
    clear();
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
  for (const p of app.pages) for (const b of app.sets[p.n].items) if (b.key === key) return b;
  if (app.s.dock) for (const b of app.dock) if (b.key === key) return b;
  return null;
};
/** Site shortcuts: a bookmark's shortcut as the first word searches that site; alone it opens the site. */
function resolve(raw: string): Hit | null {
  const m = /^(\S+)(?:\s+([\s\S]+))?$/.exec(raw.trim());
  const b = m && (app.s.bookmarks || app.s.dock) ? keyOwner(m[1].toLowerCase()) : null;
  if (!m || !b) return classify(raw);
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
  refreshBar();
  if (app.s.suggest || sug) void loadSuggest().then((m) => (sug = m).update(input.value));
});
$('bar').addEventListener('submit', (e) => e.preventDefault());
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
input.addEventListener('keydown', (e) => {
  if (sug?.key(e)) return;
  if (e.key === 'Enter' && !e.isComposing) {
    e.preventDefault();
    const hit = resolve(input.value);
    if (hit) go(hit, app.s.openIn === 'new' || (isMac ? e.metaKey : e.altKey));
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
    openUrl(list[Number(e.key) - 1].url, app.s.openIn === 'new');
  }
});
document.addEventListener('keyup', (e) => {
  if (e.key === 'Shift') delete stage.dataset.hints;
});
addEventListener('blur', () => delete stage.dataset.hints);

/* Paste to add: a link pasted anywhere on the page opens the add form with it filled in. */
document.addEventListener('paste', (e) => {
  if (document.querySelector('dialog[open]') || !app.s.bookmarks || isField(e.target) || bookmarks().length >= MAX_BOOKMARKS) return;
  const text = (e.clipboardData?.getData('text') || '').trim();
  const url = text && !/\s/.test(text) ? webAddress(text) : null;
  if (!url) return;
  e.preventDefault();
  void loadEditor().then((m) => m.openEditor(-1, url));
});

/* Chrome's sync storage is full: say so once, since the change on screen did not save. */
addEventListener('nexchrome:full', () => {
  const more = node('button', { type: 'button', className: 'linkish', textContent: 'See storage' });
  const t = node('p', { className: 'toast surface', role: 'alert' }, ['Sync storage is full, so your last change was not saved. ', more]);
  more.addEventListener('click', () => void loadPanel().then((m) => m.togglePanel(true, 'more')));
  t.addEventListener('click', () => t.remove());
  stage.append(t);
});

addBtn.addEventListener('click', () => void loadEditor().then((m) => m.openEditor(-1)));
gear.addEventListener('click', () => void loadPanel().then((m) => m.togglePanel()));
$('emptyOpen').addEventListener('click', () =>
  void loadPanel().then((m) => m.togglePanel(true, 'home')),
);

/* ---------- Start ---------- */
apply();
refreshBar();
if (params.has('f') && app.s.search) input.focus();

/* Sync storage is the source of truth: read it once, then follow changes from other tabs and devices. */
function takeRemote(data: Record<string, unknown>): void {
  const was = stable([app.s, app.pages]);
  // A page list nobody has changed yet follows the old Bookmark sets setting.
  const plain = stable(app.pages) === stable(readPages(null, Number(app.base.sets)));
  if ('settings' in data) {
    app.base = readSettings(data.settings ?? null);
    cache(BASE_CACHE, app.base);
  }
  if ('pages' in data || ('settings' in data && plain)) {
    app.pages = readPages(data.pages, Number(app.base.sets));
    cache(PAGES_CACHE, app.pages);
  }
  if ('layout' in data) {
    app.free = data.layout ? cleanLayout(data.layout) : null;
    cache(FREE_CACHE, app.free);
  }
  let changed = 'layout' in data;
  if ('dock' in data) {
    const items = cleanItems((data.dock as { items?: unknown } | null)?.items);
    if (stable(items) !== stable(app.dock)) {
      app.dock = items;
      cache(DOCK_CACHE, { name: 'Dock', items });
      changed = true;
    }
  }
  if (app.sets.some((_, i) => 'set' + i in data)) {
    const merged = readSets(app.sets.map((set, i) => ('set' + i in data ? data['set' + i] : set)));
    if (stable(merged) !== stable(app.sets)) {
      app.sets = merged;
      changed = true;
    }
  }
  // A page deleted elsewhere falls back to the first page.
  app.s = effOf(app.s.set);
  cacheOpen();
  const turned = stable([app.s, app.pages]) !== was;
  if (changed || turned) apply();
  if (turned) app.onPage();
  if (Object.keys(data).some((k) => k === 'wl' || k === 'ev' || k.startsWith('w_') || k.startsWith('p_'))) {
    void loadWidgets().then((m) => m.takeRemote(data));
  }
}
void loadAll().then((all) => {
  if (!all) return;
  const sets = Object.fromEntries(app.sets.map((_, i) => ['set' + i, all['set' + i]]));
  takeRemote({ settings: all.settings ?? null, pages: all.pages ?? null, ...sets, dock: all.dock ?? null, layout: all.layout ?? null });
  // Saved themes from versions 0.2 to 0.4, which had a theme feature. Unknown settings are already ignored.
  if (all.themes) drop('themes');
  if (Array.isArray(all.wl) && all.wl.length) void loadWidgets().then((m) => m.start(all));
  // A computer with nothing set up yet gets the first-run card, once.
  const fresh = !all.settings && !(Array.isArray(all.wl) && all.wl.length) && !app.dock.length && app.sets.every((set) => !set.items.length);
  if (fresh && !localStorage.getItem('nx-start')) void loadStart().then((m) => m.show());
});
onRemoteChange(takeRemote);
