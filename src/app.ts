// Shared page state. The first-paint code and the parts loaded on demand (settings panel, editor,
// photo, widgets) all read and change settings through here.
import { readSets, type Bookmark, type BookmarkSet } from './core/bookmarks';
import { cachedLib, cachedPotd, cachedPre, cachedSettings, loadCached, PHOTO_META, photoFor, POTD_META, PRE_META, SETS_CACHE, SETTINGS_CACHE, tabCount, type PhotoMeta } from './core/paint';
import { DEFAULTS, readSettings, type Settings } from './core/settings';
import { cache, put } from './core/store';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const stage = $('stage');

export const app = {
  s: cachedSettings(),
  sets: loadCached(SETS_CACHE, readSets) as BookmarkSet[],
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
