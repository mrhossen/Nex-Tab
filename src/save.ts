// Saving settings and photos: used only by the parts that load on demand (settings panel, wallpaper, photos,
// arranging), so it stays out of the first-paint file. The state itself lives in app.ts.
import { app, BASE_CACHE, cacheOpen, effOf, FREE_CACHE, pageOf, savePages } from './app';
import type { Layout } from './core/layout';
import { pick, pickBg } from './core/pages';
import { PHOTO_META, POTD_META, PRE_META, type PhotoMeta } from './core/paint';
import { DEFAULTS, readSettings, type Settings } from './core/settings';
import { cache, put, stable } from './core/store';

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
  const s = readSettings(app.s), p = pageOf(s.set), multi = app.pages.length > 1, was = stable(p);
  // With two or more pages, a layout change belongs to the page on screen, and so does its own background.
  if (multi && stable(pick(s)) !== stable(pick(effOf(p.n)))) p.lay = pick(s);
  if (p.look) p.look = pickBg(s);
  if (stable(p) !== was) savePages();
  app.base = { ...s, ...(multi ? pick(app.base) : {}), ...(p.look ? pickBg(app.base) : {}) };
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

