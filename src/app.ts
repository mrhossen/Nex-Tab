// Shared page state. The first-paint code and the parts loaded on demand (settings panel, editor,
// photo, widgets) all read and change settings through here.
import { readSets, type Bookmark, type BookmarkSet } from './core/bookmarks';
import { cachedPhoto, cachedSettings, loadCached, PHOTO_META, SETS_CACHE, SETTINGS_CACHE, type PhotoMeta } from './core/paint';
import { DEFAULTS, readSettings, type Settings } from './core/settings';
import { cache, put } from './core/store';

export const $ = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;
export const stage = $('stage');

export const app = {
  s: cachedSettings(),
  sets: loadCached(SETS_CACHE, readSets) as BookmarkSet[],
  photo: cachedPhoto() as PhotoMeta | null,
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

export function setPhotoMeta(meta: PhotoMeta | null): void {
  app.photo = meta;
  cache(PHOTO_META, meta);
}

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
