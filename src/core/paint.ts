// Turns settings into attributes on the page root. Used by the first-paint script, so the very first
// frame has the right theme, and again by the page whenever a setting changes.
import { isScene, PERIODS, periodOf, readSettings, type Settings } from './settings';

export const SETTINGS_CACHE = 'nx-settings';
export const SETS_CACHE = 'nx-sets';
export const PHOTO_META = 'nx-photo';

/** What this device knows about its own photo. The photo never syncs. */
export interface PhotoMeta {
  /** Average color, painted before the image is decoded. */
  avg: string;
  /** Main hue for "Match colors to photo", or null for a grey photo. */
  hue: number | null;
  /** Relative brightness, 0 to 1, for the automatic text color. */
  lum: number;
}

export function readPhotoMeta(raw: unknown): PhotoMeta | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.avg !== 'string' || !/^#[0-9a-f]{6}$/i.test(m.avg)) return null;
  const hue = typeof m.hue === 'number' && Number.isFinite(m.hue) ? Math.round(m.hue) % 360 : null;
  const lum = typeof m.lum === 'number' && Number.isFinite(m.lum) ? Math.min(1, Math.max(0, m.lum)) : 0.5;
  return { avg: m.avg, hue, lum };
}

export function loadCached<T>(key: string, read: (v: unknown) => T): T {
  try {
    return read(JSON.parse(localStorage.getItem(key) || 'null'));
  } catch {
    return read(null);
  }
}

export const cachedSettings = (): Settings => loadCached(SETTINGS_CACHE, readSettings);
export const cachedPhoto = (): PhotoMeta | null => loadCached(PHOTO_META, readPhotoMeta);

/** The palette on screen: the chosen one, or the one for this part of the day. */
export const wallFor = (s: Settings, hour = new Date().getHours()): string => (s.tod ? PERIODS[periodOf(hour)][1] : s.wall);

/** Adds the scenes style sheet once. It holds the drawings for every scene, so it loads only when needed. */
export function loadScenes(): void {
  if (document.getElementById('nx-scenes')) return;
  const link = document.createElement('link');
  link.id = 'nx-scenes';
  link.rel = 'stylesheet';
  link.href = 'scenes.css';
  document.head.append(link);
}

/** True when the page shows its dark colors: Dark, True black, or Auto on a computer set to dark. */
export const isDark = (s: Settings): boolean =>
  s.scheme === 'dark' || s.tone === 'black' || (s.scheme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
/** The settings as painted: with "Different look in dark mode", dark uses its own background and palette. */
export const shown = (s: Settings): Settings => (s.split && isDark(s) ? { ...s, bg: s.bgD, wall: s.wallD } : s);

export function paintStage(stage: HTMLElement, saved: Settings, photo: PhotoMeta | null): void {
  const s = shown(saved);
  const d = stage.dataset;
  const usePhoto = s.theme === 'glass' && s.bg === 'photo' && !!photo;
  d.theme = s.theme;
  d.strength = s.strength;
  d.wall = wallFor(s);
  // A photo that lives on another device falls back to a built-in style here.
  const wall = stage.querySelector<HTMLElement>('#wall');
  const scene = s.theme === 'glass' && isScene(s.bg);
  if (wall) {
    wall.dataset.bg = s.bg === 'photo' && !photo ? 'glow' : s.bg;
    if (scene) {
      wall.dataset.scene = '';
      loadScenes();
    }
    else delete wall.dataset.scene;
  }
  // Automatic text color: on a photo with Auto appearance, light or dark follows the photo.
  // Scenes are all dark, so text is always light on them.
  const scheme = scene || s.tone === 'black' ? 'dark' : s.scheme === 'auto' && usePhoto && photo ? (photo.lum > 0.58 ? 'light' : 'dark') : s.scheme;
  if (scheme === 'auto') delete d.scheme;
  else d.scheme = scheme;
  stage.style.setProperty('--dim', String(s.dim / 100));
  stage.style.setProperty('--greet-scale', String(s.greetSize / 100));
  d.pageSize = s.pageSize;
  if (s.greetFont === 'system') delete d.greetFont;
  else d.greetFont = s.greetFont;
  if (usePhoto && s.photoTint && photo.hue !== null) {
    d.photoTint = '';
    stage.style.setProperty('--ph', String(photo.hue));
  } else delete d.photoTint;
  if (usePhoto) stage.style.setProperty('--photo-avg', photo.avg);
  else stage.style.removeProperty('--photo-avg');
  if (s.tone === 'normal') delete d.tone;
  else d.tone = s.tone;
  if (s.seed) {
    d.seed = '';
    stage.style.setProperty('--seed', s.seed);
  } else delete d.seed;
  d.search = s.search ? 'on' : 'off';
  d.bookmarks = s.bookmarks ? 'on' : 'off';
}
