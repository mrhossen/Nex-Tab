// The page at first paint: the search bar, the bookmark tiles and the keys that drive them.
// Everything else (settings panel, editor, photo, widgets) loads only when it is first used.
import './styles/core.css';
import { $, app, bookmarks, isField, node, saveSet, setSettings, stage } from './app';
import { hostOf, hueOf, MAX_BOOKMARKS, readSets, siteSearchUrl, type Bookmark, styleTileIcon } from './core/bookmarks';
import { classify, webAddress, type Hit } from './core/classify';
import { faviconUrl, isRealIcon } from './core/favicon';
import { getIcons, onIconChange } from './core/icons';
import { go, openUrl } from './core/nav';
import { paintStage, SETS_CACHE, SETTINGS_CACHE } from './core/paint';
import { greeting, readSettings } from './core/settings';
import { cache, loadAll, onRemoteChange, stable } from './core/store';
import { loadEditor, loadPanel, loadPhoto, loadWidgets } from './lazy';

const input = $<HTMLInputElement>('q');
const result = $('result');
const tiles = $<HTMLUListElement>('tiles');
const addBtn = $<HTMLButtonElement>('addBtn');
const gear = $<HTMLButtonElement>('gear');

/* ---------- Focus: the one real unknown ----------
   Chrome gives keyboard focus to its own address bar on a new tab. With the experimental setting on,
   the page reloads itself once through chrome.tabs, which hands focus to the page. */
const params = new URLSearchParams(location.search);
/** The Studio: this page in Chrome's side panel, showing only the settings. Changes show in every open new tab. */
const studio = params.has('studio');
if (studio) document.title = 'Nex Tab Studio';
if (app.s.focusBar && app.s.search && !params.has('f') && !studio) {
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
  tiles.replaceChildren(
    ...list.map((b, i) => {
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
      else if (s.bmIcon === 'site') addIcon(icon, b.url);
      a.append(icon, node('span', { className: 'tile-name', textContent: b.name }));
      const edit = node('button', { type: 'button', className: 'tile-edit surface' });
      edit.setAttribute('aria-label', `Edit ${b.name}`);
      edit.innerHTML =
        '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><circle cx="2" cy="6" r="1.2"/><circle cx="6" cy="6" r="1.2"/><circle cx="10" cy="6" r="1.2"/></svg>';
      edit.addEventListener('click', () => void loadEditor().then((m) => m.openEditor(i)));
      li.append(a, edit);
      if (s.numKeys && i < 9) {
        const num = node('span', { className: 'tile-num', textContent: String(i + 1) });
        num.setAttribute('aria-hidden', 'true');
        li.append(num);
      }
      return li;
    }),
  );
  const full = list.length >= MAX_BOOKMARKS;
  addBtn.disabled = full;
  addBtn.title = full ? '12 bookmarks is the limit. Remove one to add another.' : 'Add bookmark';
  tiles.hidden = !s.bookmarks || list.length === 0;
  $('bmEmpty').hidden = !s.bookmarks || list.length > 0;
  addBtn.hidden = !s.bookmarks;
  loadOwnIcons();
}

/* Icons uploaded on this device. They load once, after the first frame, and the tiles redraw. */
const ownIcons: Record<string, string> = {};
const asked = new Set<string>();
function loadOwnIcons(): void {
  const ids = app.sets.flatMap((set) => set.items.map((b) => b.ic)).filter((id): id is string => !!id && !asked.has(id));
  if (!ids.length) return;
  ids.forEach((id) => asked.add(id));
  void getIcons(ids).then((got) => {
    if (!Object.keys(got).length) return;
    Object.assign(ownIcons, got);
    renderBookmarks();
  });
}
onIconChange((ids) => {
  ids.forEach((id) => {
    asked.delete(id);
    delete ownIcons[id];
  });
  renderBookmarks();
  loadOwnIcons();
});
function addOwnIcon(icon: HTMLElement, src: string): void {
  icon.classList.add('has-fav', 'has-own');
  icon.append(node('img', { className: 'tile-own', alt: '', draggable: false, src }));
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

function renderSets(): void {
  const box = $('sets');
  const n = Number(app.s.sets);
  box.hidden = !app.s.bookmarks || n < 2;
  box.replaceChildren(
    ...app.sets.slice(0, n).map((set, i) => {
      const tab = node('button', { type: 'button', className: 'set-tab', textContent: set.name });
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(i === app.s.set));
      tab.addEventListener('click', () => {
        setSettings({ set: i });
        ($('sets').children[i] as HTMLElement | undefined)?.focus();
      });
      return tab;
    }),
  );
}

/** Drag a tile to a new spot. Alt with the arrow keys does the same from the keyboard. */
function moveBookmark(from: number, to: number): void {
  const list = bookmarks();
  if (from === to || from < 0 || to < 0 || from >= list.length || to >= list.length) return;
  list.splice(to, 0, list.splice(from, 1)[0]);
  saveSet(app.s.set);
  renderBookmarks();
}
let dragFrom = -1;
const wrapOf = (t: EventTarget | null) => (t instanceof Element ? t.closest<HTMLElement>('.tile-wrap') : null);
tiles.addEventListener('dragstart', (e) => {
  const li = wrapOf(e.target);
  if (!li) return;
  dragFrom = Number(li.dataset.i);
  li.classList.add('dragging');
  e.dataTransfer?.setData('text/x-nexchrome', String(dragFrom));
});
tiles.addEventListener('dragover', (e) => {
  const li = wrapOf(e.target);
  if (dragFrom < 0 || !li) return;
  e.preventDefault();
  tiles.querySelectorAll('.drop-before').forEach((x) => x !== li && x.classList.remove('drop-before'));
  li.classList.add('drop-before');
});
tiles.addEventListener('drop', (e) => {
  const li = wrapOf(e.target);
  if (dragFrom < 0 || !li) return;
  e.preventDefault();
  moveBookmark(dragFrom, Number(li.dataset.i));
});
tiles.addEventListener('dragend', () => {
  dragFrom = -1;
  tiles.querySelectorAll('.dragging, .drop-before').forEach((x) => x.classList.remove('dragging', 'drop-before'));
});
tiles.addEventListener('keydown', (e) => {
  const li = wrapOf(e.target);
  if (!li || !e.altKey || !(e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
  e.preventDefault();
  e.stopPropagation();
  const from = Number(li.dataset.i), to = from + (e.key === 'ArrowRight' ? 1 : -1);
  moveBookmark(from, to);
  (tiles.children[Math.max(0, Math.min(to, bookmarks().length - 1))]?.querySelector('.tile') as HTMLElement | null)?.focus();
});

/* ---------- Search bar ---------- */
/** The bookmark that owns a shortcut, in the sets on screen. Shortcuts are unique across all sets. */
const keyOwner = (key: string): Bookmark | null => {
  for (const set of app.sets.slice(0, Number(app.s.sets))) for (const b of set.items) if (b.key === key) return b;
  return null;
};
/** Site shortcuts: a bookmark's shortcut as the first word searches that site; alone it opens the site. */
function resolve(raw: string): Hit | null {
  const m = /^(\S+)(?:\s+([\s\S]+))?$/.exec(raw.trim());
  const b = m && app.s.bookmarks ? keyOwner(m[1].toLowerCase()) : null;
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
input.addEventListener('input', refreshBar);
$('bar').addEventListener('submit', (e) => e.preventDefault());
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);
input.addEventListener('keydown', (e) => {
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
  paintStage(stage, s, app.photo);
  renderBookmarks();
  renderSets();
  $('empty').hidden = s.search || s.bookmarks;
  renderGreeting();
  if (s.theme === 'glass' && s.bg === 'photo' && app.photo) void loadPhoto().then((m) => m.showPhoto());
  else stage.style.removeProperty('--photo');
  zen.wake();
  const json = JSON.stringify(app.sets);
  if (json !== lastSetsJson) cache(SETS_CACHE, app.sets);
  lastSetsJson = json;
  for (const fn of app.listeners) fn();
}
app.apply = apply;
// A separate dark look follows the computer switching between light and dark.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => app.s.split && apply());

/* ---------- Zen mode: after a few idle seconds only the background is left ---------- */
const zen = {
  timer: 0 as ReturnType<typeof setTimeout> | 0,
  wake(): void {
    delete stage.dataset.zen;
    clearTimeout(zen.timer);
    if (app.s.zen && !studio) zen.timer = setTimeout(zen.rest, 3500);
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
  if (typing || panelOpen || e.metaKey || e.ctrlKey || e.altKey || !app.s.bookmarks) return;
  const list = bookmarks();
  if (e.key === 'Shift' && app.s.numKeys) stage.dataset.hints = '';
  else if (app.s.numKeys && /^[1-9]$/.test(e.key) && list[Number(e.key) - 1]) {
    e.preventDefault();
    const tile = tiles.children[Number(e.key) - 1]?.querySelector('.tile');
    tile?.classList.add('pressed');
    setTimeout(() => tile?.classList.remove('pressed'), 220);
    openUrl(list[Number(e.key) - 1].url, app.s.openIn === 'new');
  } else if (Number(app.s.sets) > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !wrapOf(e.target)) {
    e.preventDefault();
    const n = Number(app.s.sets);
    setSettings({ set: (app.s.set + (e.key === 'ArrowRight' ? 1 : n - 1)) % n });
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

addBtn.addEventListener('click', () => void loadEditor().then((m) => m.openEditor(-1)));
gear.addEventListener('click', () => void loadPanel().then((m) => m.togglePanel()));
$('emptyOpen').addEventListener('click', () =>
  void loadPanel().then((m) => {
    m.showTab('page');
    m.togglePanel(true);
  }),
);

/* ---------- Start ---------- */
apply();
refreshBar();
if (params.has('f') && app.s.search) input.focus();

/* Sync storage is the source of truth: read it once, then follow changes from other tabs and devices. */
function takeRemote(data: Record<string, unknown>): void {
  let changed = false;
  if ('settings' in data) {
    const next = readSettings(data.settings ?? null);
    if (stable(next) !== stable(app.s)) {
      app.s = next;
      cache(SETTINGS_CACHE, next);
      changed = true;
    }
  }
  if (['set0', 'set1', 'set2'].some((k) => k in data)) {
    const merged = readSets([0, 1, 2].map((i) => ('set' + i in data ? data['set' + i] : app.sets[i])));
    if (stable(merged) !== stable(app.sets)) {
      app.sets = merged;
      changed = true;
    }
  }
  if (changed) apply();
  if (Object.keys(data).some((k) => k === 'wl' || k.startsWith('w_') || k.startsWith('p_'))) {
    void loadWidgets().then((m) => m.takeRemote(data));
  }
}
void loadAll().then((all) => {
  if (!all) return;
  takeRemote({ settings: all.settings ?? null, set0: all.set0, set1: all.set1, set2: all.set2 });
  if (Array.isArray(all.wl) && all.wl.length) void loadWidgets().then((m) => m.start(all));
});
onRemoteChange(takeRemote);
// The toolbar button opens the Studio in the side panel. Chrome remembers this, so it costs nothing later.
if (studio) void loadPanel().then((m) => m.togglePanel(true));
else void chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});
