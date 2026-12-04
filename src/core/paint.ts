// Turns settings into attributes on the page root. Used by the first-paint script, so the very first
// frame has the right theme, and again by the page whenever a setting changes.
import { cleanLayout, LAYOUTS, LAY_CACHE, placeParts, type Layout } from './layout';
import { isScene, PERIODS, periodOf, readSettings, type Preset, type Settings } from './settings';

export const SETTINGS_CACHE = 'nx-settings';
export const SETS_CACHE = 'nx-sets';
export const PHOTO_META = 'nx-photo';

/** Your photos' details on this computer, newest last. The photos never sync. */
export const POTD_META = 'nx-potd';
/** The ready-made photos' measured details, by name, once each has been shown. */
export const PRE_META = 'nx-pre';
const TAB_COUNT = 'nx-tabs';

export const COMMONS = 'https://commons.wikimedia.org/';
export interface Credit { title: string; by: string; license: string; url: string }
/** What this computer knows about one photo, for the first frame. */
export interface PhotoMeta {
  /** Its key in IndexedDB. The single photo from before 0.7 keeps the key "current". */
  id: string;
  /** Average color, painted before the image is decoded. */
  avg: string;
  /** Main hue for "Match colors to photo", or null for a grey photo. */
  hue: number | null;
  /** Brightness, 0 to 1, of the middle band where the text sits. */
  lum: number;
  /** A 16 px wide blurred copy as a data URL, shown until the photo is decoded. */
  tiny?: string;
  /** The middle is busy or mid-grey, so a soft shade goes behind the text. */
  shade?: boolean;
  /** Daily photo only: the date, and the category it came from ('' for the picture of the day). */
  day?: string;
  cat?: string;
  /** A photo from Wikimedia Commons: its credit line and its page there. */
  credit?: Credit;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
export function readPhotoMeta(raw: unknown, fallbackId = 'current'): PhotoMeta | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Record<string, unknown>;
  if (typeof m.avg !== 'string' || !/^#[0-9a-f]{6}$/i.test(m.avg)) return null;
  const hue = typeof m.hue === 'number' && Number.isFinite(m.hue) ? Math.round(m.hue) % 360 : null;
  const lum = typeof m.lum === 'number' && Number.isFinite(m.lum) ? Math.min(1, Math.max(0, m.lum)) : 0.5;
  const out: PhotoMeta = { id: typeof m.id === 'string' && /^[\w-]{1,24}$/.test(m.id) ? m.id : fallbackId, avg: m.avg, hue, lum };
  if (typeof m.tiny === 'string' && /^data:image\/(webp|jpeg|png);base64,[\w+/=]+$/.test(m.tiny) && m.tiny.length < 4096) out.tiny = m.tiny;
  if (m.shade === true) out.shade = true;
  if (typeof m.day === 'string') out.day = m.day.slice(0, 10);
  if (typeof m.cat === 'string' && /^[a-z]{1,8}$/.test(m.cat)) out.cat = m.cat;
  const c = m.credit as Record<string, unknown> | undefined;
  // The link only ever goes to the photo's page on Wikimedia Commons, also when it comes from a backup file.
  if (c && typeof c === 'object' && str(c.url, 400).startsWith(COMMONS)) out.credit = { title: str(c.title, 120), by: str(c.by, 120), license: str(c.license, 40), url: str(c.url, 400) };
  return out;
}

/** The photo list. Before 0.7 there was one photo object; it becomes photo 1, so nothing is lost. */
export function readLib(raw: unknown): PhotoMeta[] {
  const list = Array.isArray(raw) ? raw : raw ? [raw] : [];
  return list.map((m) => readPhotoMeta(m)).filter((m): m is PhotoMeta => !!m).slice(0, 12);
}

export function loadCached<T>(key: string, read: (v: unknown) => T): T {
  try {
    return read(JSON.parse(localStorage.getItem(key) || 'null'));
  } catch {
    return read(null);
  }
}

export const cachedSettings = (): Settings => loadCached(SETTINGS_CACHE, readSettings);
export const cachedLib = (): PhotoMeta[] => loadCached(PHOTO_META, readLib);
export const cachedPre = (): Record<string, PhotoMeta> =>
  loadCached(PRE_META, (v) => Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).map(([k, m]) => [k, readPhotoMeta(m, 'pre-' + k)]).filter(([, m]) => m)));
// Colors of the ready-made photos for the first frame, until each has been measured on this computer.
const PRE_AVG: Record<Preset, [string, number, number]> = {
  dusk: ['#7c5574', 330, 0.5], sunrise: ['#8b6a77', 30, 0.6], alpine: ['#7f97b9', 225, 0.7], dunes: ['#d79a62', 50, 0.75], lake: ['#5f8f80', 165, 0.7], aurora: ['#0f2238', 175, 0.15],
};
const readyMeta = (name: Preset, pre: Record<string, PhotoMeta>): PhotoMeta => {
  const [avg, hue, lum] = PRE_AVG[name];
  return pre[name] ?? { id: 'pre-' + name, avg, hue, lum };
};
export const cachedPotd = (): PhotoMeta | null => loadCached(POTD_META, (v) => readPhotoMeta(v, 'potd'));

/** Counts new tabs on this computer, for "Every tab". Only the first-paint script adds one. */
export function tabCount(add = false): number {
  let n = 0;
  try {
    n = Number(localStorage.getItem(TAB_COUNT)) || 0;
    if (add) localStorage.setItem(TAB_COUNT, String(++n % 1e6));
  } catch {
    /* storage blocked: always the first photo */
  }
  return n;
}

const dayNumber = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / 864e5);
const prefersDark = () => typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

/** The photo for this tab: the daily photo, a ready-made one, the dark mode photo, or one of yours by the Change photo rule. */
export function photoFor(s: Settings, lib: PhotoMeta[], potd: PhotoMeta | null, tabs: number, pre: Record<string, PhotoMeta> = {}): PhotoMeta | null {
  if (s.theme !== 'glass' || s.bg !== 'photo') return null;
  if (s.potd && potd) return potd;
  // A ready-made photo, or Dusk when this computer has none of yours, so Photo always shows something.
  if (s.wpPre || !lib.length) return readyMeta(s.wpPre || 'dusk', pre);
  const dark = lib[s.wpDark];
  if (dark && (s.scheme === 'dark' || (s.scheme === 'auto' && prefersDark()))) return dark;
  // The dark mode photo sits out of the light rotation, unless it is the only one.
  const pool = lib.length > 1 && dark ? lib.filter((m) => m !== dark) : lib;
  const n = s.wpRotate === 'day' ? dayNumber() : s.wpRotate === 'tab' ? tabs : -1;
  return n < 0 ? (lib[s.wpPick] ?? lib[0]) : pool[n % pool.length];
}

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

export function paintStage(stage: HTMLElement, s: Settings, photo: PhotoMeta | null, free?: Layout | null): void {
  const d = stage.dataset;
  d.theme = s.theme;
  d.strength = s.strength;
  d.wall = wallFor(s);
  // A photo that lives on another device falls back to a built-in style here.
  const wall = stage.querySelector<HTMLElement>('#wall');
  const bg = s.bg === 'photo' && !photo ? s.bgPrev : s.bg;
  const scene = s.theme === 'glass' && isScene(bg);
  if (wall) {
    wall.dataset.bg = bg;
    const w = wall.style;
    if (photo) {
      w.setProperty('--wp-size', s.wpFit === 'fit' ? 'contain' : 'cover');
      w.setProperty('--wp-x', s.wpX + '%');
      w.setProperty('--wp-y', s.wpY + '%');
      w.setProperty('--wp-blur', s.wpBlur + 'px');
      if (photo.tiny) w.setProperty('--photo-tiny', `url("${photo.tiny}")`);
      else w.removeProperty('--photo-tiny');
    }
    wall.toggleAttribute('data-blur', !!photo && s.wpBlur > 0);
    if (scene) {
      wall.dataset.scene = '';
      loadScenes();
    }
    else delete wall.dataset.scene;
  }
  // Automatic text color: on a photo with Auto appearance, light or dark follows the photo.
  // Scenes are all dark, so text is always light on them.
  const scheme = scene ? 'dark' : s.scheme === 'auto' && photo ? (photo.lum > 0.58 ? 'light' : 'dark') : s.scheme;
  if (scheme === 'auto') delete d.scheme;
  else d.scheme = scheme;
  stage.style.setProperty('--dim', String(s.dim / 100));
  stage.style.setProperty('--greet-scale', String(s.greetSize / 100));
  d.pageSize = s.pageSize;
  if (s.greetFont === 'system') delete d.greetFont;
  else d.greetFont = s.greetFont;
  if (photo && s.photoTint && photo.hue !== null) {
    d.photoTint = '';
    stage.style.setProperty('--ph', String(photo.hue));
  } else delete d.photoTint;
  if (photo?.shade) d.shade = '';
  else delete d.shade;
  if (photo) stage.style.setProperty('--photo-avg', photo.avg);
  else stage.style.removeProperty('--photo-avg');
  d.search = s.search ? 'on' : 'off';
  d.bookmarks = s.bookmarks ? 'on' : 'off';
  // The dock's room is kept from the first frame; the dock itself arrives with its own files.
  stage.toggleAttribute('data-dock', s.dock);
  stage.toggleAttribute('data-dock-hide', s.dock && s.dockHide);
  d.dockSize = s.dockSize;
  d.dockShelf = s.dockShelf;
  if (s.dockPos === 'top') d.dockPos = 'top';
  else delete d.dockPos;
  placeParts(stage, s.layout === 'col' ? null : s.layout === 'free' ? (free ?? loadCached(LAY_CACHE, cleanLayout)) : LAYOUTS[s.layout]);
}
