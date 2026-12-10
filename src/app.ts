// Shared page state. The first-paint code and the parts loaded on demand (settings panel, editor,
// photo, widgets) all read and change settings through here.
import { cleanItems, MAX_BOOKMARKS, readFolders, readSets, type Bookmark, type BookmarkSet } from './core/bookmarks';
import { cleanLayout, LAY_CACHE, type Layout } from './core/layout';
import { pick, readPages, type Page } from './core/pages';
import { cachedLib, cachedPotd, cachedPre, cachedSettings, loadCached, PHOTO_META, photoFor, POTD_META, PRE_META, SETS_CACHE, SETTINGS_CACHE, tabCount, type PhotoMeta } from './core/paint';
import { DEFAULTS, readSettings, type Settings } from './core/settings';
import { cache, drop, put, stable } from './core/store';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const stage = $('stage');
export const DOCK_CACHE = 'nx-dock', FOLDERS_CACHE = 'nx-folders';
/** On this computer: the shared settings, the page list, the shared Custom layout, and the page last shown.
 *  "nx-settings" holds the settings of the page a new tab opens on, so the first frame needs no page code. */
export const BASE_CACHE = 'nx-base', PAGES_CACHE = 'nx-pages', FREE_CACHE = 'nx-free', PAGE_NOW = 'nx-page';
const base = loadCached(BASE_CACHE, (v) => (v ? readSettings(v) : null)) ?? cachedSettings();
const pages = loadCached(PAGES_CACHE, (v) => readPages(v, Number(base.sets)));
const first = cachedSettings();

export const app = {
  /** The settings on screen: the shared ones, with the page's own layout over them. */
  s: first,
  /** The shared settings, as synced. */
  base,
  pages,
  /** The shared Custom layout, synced as the item "layout". A page can have its own. */
  free: loadCached(FREE_CACHE, (v) => (v ? cleanLayout(v) : null)) ?? loadCached(LAY_CACHE, (v) => (v ? cleanLayout(v) : null)) as Layout | null,
  /** Shows the widgets of the page on screen. Set by the widget code once it loads. */
  onPage: (): void => {},
  /** Gives the cards on every page to page n, or removes page n's cards (drop). Returns an undo. Set by the widget code. */
  pageCards: ((): (() => void) => () => {}) as (n: number, drop?: boolean) => () => void,
  sets: loadCached(SETS_CACHE, readSets) as BookmarkSet[],
  /** The dock's own list, separate from the sets. Synced as the item "dock". */
  dock: loadCached(DOCK_CACHE, (v) => cleanItems((v as { items?: unknown } | null)?.items)),
  /** What each folder holds, by folder id. Each folder is synced as its own item, f_<id>. */
  folders: loadCached(FOLDERS_CACHE, readFolders),
  /** Builds one bookmark tile. Set by main.ts, so the grid and the dock share it. */
  tile: (() => document.createElement('li')) as (b: Bookmark, i: number, where: Where) => HTMLLIElement,
  /** Adds drag and Alt+arrow moves to a list of tiles. Set by main.ts. */
  bindList: (() => {}) as (ul: HTMLElement, where: Where) => void,
  /** The tile being dragged, so it can drop in either list. */
  drag: null as { w: Where; i: number } | null,
  /** Your photos on this computer, and the cached photo of the day. */
  lib: cachedLib(),
  potd: cachedPotd(),
  pre: cachedPre(),
  /** This tab's number, counted by the first-paint script, for "Every tab". */
  tabs: tabCount(),
  /** Re-applies every setting to the page. Set by main.ts. */
  apply: (): void => {},
  /** Called after every apply, so an open settings panel can follow along. */
  listeners: new Set<() => void>(),
};

export const bookmarks = (): Bookmark[] => app.sets[app.s.set]?.items ?? app.sets[0].items;

/* ---------- Pages ---------- */
export const pageOf = (n: number): Page => app.pages.find((p) => p.n === n) ?? app.pages[0];
/** The settings for a page: the shared ones with its own layout over them. */
export const effOf = (n: number): Settings => ({ ...app.base, ...pageOf(n).lay, set: pageOf(n).n });
export const freeOf = (n: number): Layout | null => pageOf(n).free ?? app.free;
/** Keeps this computer's copies right for the first frame of the next new tab. */
export function cacheOpen(): void {
  const n = app.base.pgOpen === 'first' ? app.pages[0].n : app.s.set;
  cache(SETTINGS_CACHE, effOf(n));
  cache(LAY_CACHE, freeOf(n));
  cache(PAGE_NOW, app.s.set);
}
// The page shown when this tab opened. Usually it is already in the cached settings.
app.s = effOf(base.pgOpen === 'first' ? pages[0].n : loadCached(PAGE_NOW, (v) => (typeof v === 'number' ? v : first.set)));
export function savePages(): void {
  cache(PAGES_CACHE, app.pages);
  put('pages', app.pages);
}
/** Shows another page. Nothing is synced, so other tabs stay on their own page. */
export function showPage(n: number): void {
  if (n === app.s.set || !app.pages.some((p) => p.n === n)) return;
  app.s = effOf(n);
  cacheOpen();
  app.apply();
  app.onPage();
}
/** Saves the Custom layout for the page on screen, or for every page when there is one. */
export function saveFree(lay: Layout): void {
  const p = pageOf(app.s.set);
  if (app.pages.length > 1) {
    p.free = lay;
    p.lay ??= pick(app.s);
    savePages();
  } else {
    app.free = lay;
    cache(FREE_CACHE, lay);
    put('layout', lay);
  }
  cacheOpen();
}

export function saveSettings(): void {
  const s = readSettings(app.s), p = pageOf(s.set), multi = app.pages.length > 1;
  // With two or more pages, a layout change belongs to the page on screen.
  if (multi && stable(pick(s)) !== stable(pick(effOf(p.n)))) {
    p.lay = pick(s);
    savePages();
  }
  app.base = multi ? { ...s, ...pick(app.base) } : s;
  app.s = effOf(p.n);
  cache(BASE_CACHE, app.base);
  put('settings', app.base);
  cacheOpen();
}

/** Changes some settings, saves them and updates the page. */
export function setSettings(patch: Partial<Settings>): void {
  Object.assign(app.s, patch);
  saveSettings();
  app.apply();
}

export function resetSettings(): void {
  app.s = { ...DEFAULTS, set: app.s.set };
  saveSettings();
  app.apply();
}

/** Which list a bookmark lives in: the grid under the search bar, the dock, or a folder (f: and its id). */
export type Where = 'grid' | 'dock' | `f:${string}`;
const fdOf = (where: Where): string => (where.startsWith('f:') ? where.slice(2) : '');
export const listOf = (where: Where): Bookmark[] => {
  const fd = fdOf(where);
  return fd ? (app.folders[fd] ??= []) : where === 'dock' ? app.dock : bookmarks();
};
/** A list with each folder swapped for the bookmarks in it. */
export const flat = (list: Bookmark[]): Bookmark[] => list.flatMap((b) => (b.fd ? app.folders[b.fd] ?? [] : [b]));
export function saveDock(): void {
  const v = { name: 'Dock', items: app.dock };
  cache(DOCK_CACHE, v);
  put('dock', v);
}
/** The list a folder sits in, with the way to save it: a page's list or the dock. */
export function homeOf(fd: string): { list: Bookmark[]; i: number; save: () => void } | null {
  for (const [n, set] of app.sets.entries()) {
    const i = set.items.findIndex((b) => b.fd === fd);
    if (i >= 0) return { list: set.items, i, save: () => saveSet(n) };
  }
  const i = app.dock.findIndex((b) => b.fd === fd);
  return i >= 0 ? { list: app.dock, i, save: saveDock } : null;
}
/** Saves a folder. An empty folder goes away, from its list too. */
export function saveFolder(fd: string): void {
  const items = app.folders[fd];
  if (items?.length) put('f_' + fd, { items });
  else {
    delete app.folders[fd];
    drop('f_' + fd);
    const home = homeOf(fd);
    if (home) {
      home.list.splice(home.i, 1);
      home.save();
    }
  }
  cache(FOLDERS_CACHE, app.folders);
}
export const saveList = (where: Where): void => (fdOf(where) ? saveFolder(fdOf(where)) : where === 'dock' ? saveDock() : saveSet(app.s.set));
/** Moves a bookmark within its list, or to another one (to -1 means the end). A folder never goes into a folder. */
export function moveItem(fw: Where, from: number, tw: Where, to: number): void {
  const a = listOf(fw), b = listOf(tw);
  if (from < 0 || from >= a.length || (fw === tw ? from === to : b.length >= MAX_BOOKMARKS || (a[from].fd && fdOf(tw)))) return;
  const [it] = a.splice(from, 1);
  b.splice(to < 0 ? b.length : to, 0, it);
  saveList(fw);
  if (tw !== fw) saveList(tw);
  app.apply();
}

export function saveSet(i: number): void {
  cache(SETS_CACHE, app.sets);
  put('set' + i, app.sets[i]);
}

/** The photo on screen in this tab, or null. */
export const photoNow = (): PhotoMeta | null => photoFor(app.s, app.lib, app.potd, app.tabs, app.pre);

export function setLib(lib: PhotoMeta[]): void {
  app.lib = lib;
  cache(PHOTO_META, lib);
}
export function setPre(name: string, meta: PhotoMeta): void {
  app.pre = { ...app.pre, [name]: meta };
  cache(PRE_META, app.pre);
}
export function setPotd(meta: PhotoMeta | null): void {
  app.potd = meta;
  cache(POTD_META, meta);
}

/** Switches to Glass with Photo, remembering the style before it for computers without the photos. */
export const toPhoto = (patch: Partial<Settings> = {}): void =>
  setSettings({ theme: 'glass', bg: 'photo', bgPrev: app.s.bg === 'photo' ? app.s.bgPrev : app.s.bg, ...patch });

export const node = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Partial<HTMLElementTagNameMap[K]> & Record<string, unknown> = {},
  kids: (Node | string)[] = [],
): HTMLElementTagNameMap[K] => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids);
  return n;
};

export const isField = (el: EventTarget | null): boolean =>
  el instanceof HTMLElement && (el.matches('input, textarea, select') || el.isContentEditable);
