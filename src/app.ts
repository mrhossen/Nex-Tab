// Shared page state. The first-paint code and the parts loaded on demand (settings panel, editor,
// photo, widgets) all read and change settings through here.
import { cleanItems, MAX_BOOKMARKS, readSets, type Bookmark, type BookmarkSet } from './core/bookmarks';
import { cachedLib, cachedPotd, cachedPre, cachedSettings, loadCached, PHOTO_META, photoFor, POTD_META, PRE_META, SETS_CACHE, SETTINGS_CACHE, tabCount, type PhotoMeta } from './core/paint';
import { DEFAULTS, readSettings, type Settings } from './core/settings';
import { cache, put } from './core/store';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const stage = $('stage');
export const DOCK_CACHE = 'nx-dock';

export const app = {
  s: cachedSettings(),
  sets: loadCached(SETS_CACHE, readSets) as BookmarkSet[],
  /** The dock's own list, separate from the sets. Synced as the item "dock". */
  dock: loadCached(DOCK_CACHE, (v) => cleanItems((v as { items?: unknown } | null)?.items)),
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

export function saveSettings(): void {
  app.s = readSettings(app.s);
  cache(SETTINGS_CACHE, app.s);
  put('settings', app.s);
}

/** Changes some settings, saves them and updates the page. */
export function setSettings(patch: Partial<Settings>): void {
  Object.assign(app.s, patch);
  saveSettings();
  app.apply();
}

export function resetSettings(): void {
  app.s = { ...DEFAULTS };
  saveSettings();
  app.apply();
}

/** Which list a bookmark lives in: the grid under the search bar, or the dock. */
export type Where = 'grid' | 'dock';
export const listOf = (where: Where): Bookmark[] => (where === 'dock' ? app.dock : bookmarks());
export function saveDock(): void {
  const v = { name: 'Dock', items: app.dock };
  cache(DOCK_CACHE, v);
  put('dock', v);
}
export const saveList = (where: Where): void => (where === 'dock' ? saveDock() : saveSet(app.s.set));
/** Moves a bookmark within its list, or to the other one (to -1 means the end). */
export function moveItem(fw: Where, from: number, tw: Where, to: number): void {
  const a = listOf(fw), b = listOf(tw);
  if (from < 0 || from >= a.length || (fw === tw ? from === to : b.length >= MAX_BOOKMARKS)) return;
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
