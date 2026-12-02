// Wallpaper: up to 6 of your own photos, and the optional photo of the day. Each photo is shrunk once,
// when it is added, to at most 2560 x 1600 and saved as WebP in IndexedDB on this computer. Only small
// details go to localStorage for the first frame: average color, hue, the middle band's brightness and a
// 16 px blurred copy. Loads only with Glass on Photo, or with the settings panel.
import { app, photoNow, setLib, setPotd, setPre, setSettings, stage } from '../app';
import type { PhotoMeta } from '../core/paint';
import type { Preset } from '../core/settings';
import { readySrc } from './ready';

// The database keeps the project's first name, so photos saved before the rename stay.
const DB = 'nexchrome', STORE = 'photo';
export const MAX_PHOTOS = 6;

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idb<T>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const d = await db();
  return new Promise<T>((resolve, reject) => {
    const req = run(d.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result as T);
    req.onerror = () => reject(req.error);
  }).finally(() => d.close());
}
export const getBlob = (id: string) => idb<Blob | undefined>('readonly', (s) => s.get(id));

/** Object URLs by photo, so a photo is read from disk once per page. */
const urls = new Map<string, string>();
const keyOf = (m: PhotoMeta) => m.id + (m.day ?? '');
export async function urlOf(m: PhotoMeta): Promise<string> {
  if (m.id.startsWith('pre-')) return readySrc(m.id.slice(4) as Preset);
  const k = keyOf(m);
  if (!urls.has(k)) {
    const blob = await getBlob(m.id).catch(() => undefined);
    if (!blob) return '';
    urls.set(k, URL.createObjectURL(blob));
  }
  return urls.get(k)!;
}

const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const canvas = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });

/**
 * Measures a photo on a 32 x 20 copy: average color, main hue (OKLab), and the brightness of the middle
 * band where the greeting, search bar and bookmarks sit. A busy or mid-grey middle asks for a soft shade.
 */
export function measure(src: CanvasImageSource, w: number, h: number): Omit<PhotoMeta, 'id'> {
  const W = 32, H = 20, c = canvas(W, H);
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { avg: '#808080', hue: null, lum: 0.5 };
  ctx.drawImage(src, 0, 0, W, H);
  const d = ctx.getImageData(0, 0, W, H).data;
  let a = 0, b = 0, r = 0, g = 0, bl = 0, band = 0, band2 = 0, n = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const R = lin(d[i]), G = lin(d[i + 1]), B = lin(d[i + 2]);
    r += d[i]; g += d[i + 1]; bl += d[i + 2];
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    a += 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    b += 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    // The middle band: rows 6 to 13 and columns 6 to 25, about where the text is on screen.
    const x = p % W, y = (p / W) | 0;
    if (y >= 6 && y < 14 && x >= 6 && x < 26) {
      const L = Math.cbrt(0.2126 * R + 0.7152 * G + 0.0722 * B);
      band += L;
      band2 += L * L;
      n++;
    }
  }
  const N = W * H, hex = (v: number) => Math.round(v / N).toString(16).padStart(2, '0');
  const hue = Math.hypot(a, b) / N < 0.015 ? null : Math.round(((Math.atan2(b, a) * 180) / Math.PI + 360) % 360);
  const lum = band / n, spread = Math.sqrt(Math.max(0, band2 / n - lum * lum));
  // A 16 px wide copy for the first frame. Scaled up, it is a soft blur of the photo.
  const t = canvas(16, Math.min(32, Math.max(4, Math.round((16 * h) / w))));
  t.getContext('2d')?.drawImage(src, 0, 0, t.width, t.height);
  const tiny = t.toDataURL('image/webp', 0.5);
  return {
    avg: `#${hex(r)}${hex(g)}${hex(bl)}`, hue, lum, ...(tiny.length < 4096 ? { tiny } : {}),
    // 0.58 is where the text flips between dark and light, so near it neither has enough contrast.
    ...(spread > 0.16 || Math.abs(lum - 0.58) < 0.12 ? { shade: true } : {}),
  };
}

/** Shrinks an image to at most 2560 x 1600 and measures it. Throws when it is not an image. */
async function shrink(file: Blob): Promise<{ blob: Blob; meta: Omit<PhotoMeta, 'id'> }> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2560 / bmp.width, 1600 / bmp.height);
  const c = canvas(Math.max(1, Math.round(bmp.width * scale)), Math.max(1, Math.round(bmp.height * scale)));
  c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.82));
  if (!blob) throw new Error('could not encode');
  return { blob, meta: measure(c, c.width, c.height) };
}

/** Adds a photo to the end of your list. Throws when the list is full or the file is not an image. */
export async function addPhoto(file: Blob): Promise<number> {
  if (app.lib.length >= MAX_PHOTOS) throw new Error('full');
  const { blob, meta } = await shrink(file);
  const id = 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  await idb('readwrite', (s) => s.put(blob, id));
  setLib([...app.lib, { id, ...meta }]);
  return app.lib.length - 1;
}

/** Removes photo i. The chosen and dark mode numbers move with the photos after it. */
export async function removePhoto(i: number): Promise<void> {
  const m = app.lib[i];
  if (!m) return;
  await idb('readwrite', (s) => s.delete(m.id)).catch(() => {});
  const u = urls.get(keyOf(m));
  if (u) URL.revokeObjectURL(u);
  urls.delete(keyOf(m));
  setLib(app.lib.filter((_, j) => j !== i));
  const s = app.s, n = app.lib.length, shift = (v: number) => (v > i ? v - 1 : v);
  setSettings({
    wpPick: Math.max(0, Math.min(shift(s.wpPick), n - 1)),
    wpDark: s.wpDark === i ? -1 : shift(s.wpDark),
  });
}

/** Replaces your photos with the ones from a backup file (data URLs). Returns how many were added. */
export async function replacePhotos(list: unknown[]): Promise<number> {
  const blobs: Blob[] = [];
  for (const v of list.slice(0, MAX_PHOTOS)) {
    if (typeof v === 'string' && /^data:image\/(webp|jpeg|png);base64,/.test(v)) blobs.push(await (await fetchData(v)).blob());
  }
  if (!blobs.length) return 0;
  while (app.lib.length) await removePhoto(app.lib.length - 1);
  let added = 0;
  for (const b of blobs) added += await addPhoto(b).then(() => 1, () => 0);
  return added;
}
/** Reads a data URL without going online: data URLs never leave the page. */
const fetchData = (url: string) => new Response(Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)));

/** Your photos as data URLs, for a backup file with "Include photos". */
export async function photoData(): Promise<string[]> {
  const out: string[] = [];
  for (const m of app.lib) {
    const blob = await getBlob(m.id).catch(() => undefined);
    if (blob) out.push(await new Promise<string>((r) => {
      const fr = new FileReader();
      fr.onload = () => r(String(fr.result));
      fr.readAsDataURL(blob);
    }));
  }
  return out;
}

/* ---------- Photo of the day ----------
   Wikimedia Commons' picture of the day, at most once a day, only while the switch is on. Commons sees
   the computer's IP address, as any website would. Nothing else is sent: no settings, no account. */
const API = 'https://commons.wikimedia.org/w/api.php?format=json&formatversion=2&origin=*&';
const TRY = 'nx-potd-try';
let fetching = false;

const text = (html: unknown) => new DOMParser().parseFromString(String(html ?? ''), 'text/html').body.textContent?.trim() ?? '';
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the Commons reply is checked field by field below
async function getJson(query: string): Promise<Record<string, any>> {
  const r = await fetch(API + query, { credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

/** Fetches today's photo when the cached one is from another day. Offline, the cached one stays. */
export async function refreshPotd(): Promise<void> {
  const day = new Date().toISOString().slice(0, 10);
  if (!app.s.potd || app.potd?.day === day || fetching) return;
  try {
    // At most one try an hour, so a computer that is offline does not ask again on every new tab.
    if (Date.now() - Number(localStorage.getItem(TRY) || 0) < 36e5) return;
    localStorage.setItem(TRY, String(Date.now()));
  } catch {
    /* no storage: try anyway */
  }
  fetching = true;
  try {
    const file = text((await getJson('action=expandtemplates&prop=wikitext&text=' + encodeURIComponent(`{{Potd/${day}}}`))).expandtemplates?.wikitext);
    if (!file || file.length > 240) throw new Error('no photo today');
    // A standard Commons thumbnail width that covers the screen.
    const want = screen.width * devicePixelRatio, width = [1280, 1920, 2560].find((w) => w >= want) ?? 2560;
    const page = (await getJson(`action=query&prop=imageinfo&iiprop=url|extmetadata&iiextmetadatafilter=Artist|LicenseShortName|ObjectName&iiurlwidth=${width}&titles=` +
      encodeURIComponent('File:' + file))).query?.pages?.[0];
    const info = page?.imageinfo?.[0], src = String(info?.thumburl || info?.url || '');
    if (!src.startsWith('https://upload.wikimedia.org/')) throw new Error('unexpected address');
    const img = await fetch(src, { credentials: 'omit', referrerPolicy: 'no-referrer' });
    if (!img.ok) throw new Error(String(img.status));
    const { blob, meta } = await shrink(await img.blob());
    await idb('readwrite', (s) => s.put(blob, 'potd'));
    const x = info.extmetadata ?? {};
    const url = String(info.descriptionurl || '');
    setPotd({
      id: 'potd', day, ...meta,
      credit: {
        title: text(x.ObjectName?.value) || file.replace(/\.\w+$/, ''), by: text(x.Artist?.value), license: text(x.LicenseShortName?.value),
        url: url.startsWith('https://commons.wikimedia.org/') ? url : 'https://commons.wikimedia.org/wiki/' + encodeURIComponent('File:' + file),
      },
    });
    app.apply();
  } catch (e) {
    console.info('Nex Tab: photo of the day is not available right now', e);
  } finally {
    fetching = false;
  }
}

/** The small credit line in the bottom corner, for the photo of the day. */
function showCredit(m: PhotoMeta | null): void {
  let el = document.getElementById('credit') as HTMLAnchorElement | null;
  if (!m?.credit) return el?.remove();
  if (!el) {
    el = Object.assign(document.createElement('a'), { id: 'credit', className: 'credit', target: '_blank', rel: 'noopener noreferrer' });
    stage.append(el);
  }
  const c = m.credit;
  el.href = c.url;
  el.textContent = [c.title, c.by && 'by ' + c.by, c.license].filter(Boolean).join(' · ') + ' · Wikimedia Commons';
  el.title = 'Photo of the day. Open its page on Wikimedia Commons.';
}

/* ---------- On screen ---------- */
/** Puts this tab's photo on the page. The first frame already shows its color and blurred copy. */
export async function showPhoto(): Promise<void> {
  if (app.s.potd) void refreshPotd();
  const m = photoNow();
  showCredit(m);
  if (!m) {
    stage.style.removeProperty('--photo');
    return;
  }
  const url = await urlOf(m);
  if (!url) return;
  const css = `url("${url}")`;
  if (stage.style.getPropertyValue('--photo') === css) return;
  const img = new Image();
  img.src = url;
  await img.decode().catch(() => {});
  const now = photoNow();
  if (!now || keyOf(now) !== keyOf(m)) return;
  stage.style.setProperty('--photo', css);
  // A photo from before 0.7, or a ready-made one seen for the first time, has no middle-band brightness or
  // blurred copy yet: measure it once now.
  if (!m.tiny && m.id !== 'potd' && img.naturalWidth) {
    const meta = { ...m, ...measure(img, img.naturalWidth, img.naturalHeight) };
    if (m.id.startsWith('pre-')) setPre(m.id.slice(4), meta);
    else setLib(app.lib.map((p) => (p === m ? meta : p)));
    app.apply();
  }
}
