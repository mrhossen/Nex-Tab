// Your own photo for Glass. It is shrunk once, when it is added, to at most 2560 x 1600 and saved as WebP
// in IndexedDB on this device. Only its average color, main hue and brightness go to localStorage,
// for the first frame. Loads only when a photo is used.
import { app, setPhotoMeta, setSettings, stage } from '../app';
import type { PhotoMeta } from '../core/paint';

// The database keeps the project's first name, so photos saved before the rename stay.
const DB = 'nexchrome', STORE = 'photo', KEY = 'current';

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

let url = '';
let loading: Promise<void> | null = null;

/** Puts the saved photo on the page. The first frame already shows its average color. */
export function showPhoto(): Promise<void> {
  if (url) {
    stage.style.setProperty('--photo', `url("${url}")`);
    return Promise.resolve();
  }
  return (loading ??= idb<Blob | undefined>('readonly', (s) => s.get(KEY))
    .then((blob) => {
      if (!blob) return;
      url = URL.createObjectURL(blob);
      const img = new Image();
      img.src = url;
      return img.decode().then(() => {
        if (app.s.theme === 'glass' && app.s.bg === 'photo') stage.style.setProperty('--photo', `url("${url}")`);
      });
    })
    .catch(() => {})
    .finally(() => (loading = null)));
}

const lin = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
/** Average color, main hue (OKLab) and brightness, measured once on an 8 x 8 copy. */
export function measure(source: CanvasImageSource): PhotoMeta {
  const c = document.createElement('canvas');
  c.width = c.height = 8;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return { avg: '#808080', hue: null, lum: 0.5 };
  ctx.drawImage(source, 0, 0, 8, 8);
  const d = ctx.getImageData(0, 0, 8, 8).data;
  let a = 0, b = 0, r = 0, g = 0, bl = 0, y = 0;
  for (let i = 0; i < d.length; i += 4) {
    const R = lin(d[i]), G = lin(d[i + 1]), B = lin(d[i + 2]);
    r += d[i]; g += d[i + 1]; bl += d[i + 2];
    y += 0.2126 * R + 0.7152 * G + 0.0722 * B;
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    a += 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    b += 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  }
  const hex = (v: number) => Math.round(v / 64).toString(16).padStart(2, '0');
  const hue = Math.hypot(a, b) / 64 < 0.015 ? null : Math.round(((Math.atan2(b, a) * 180) / Math.PI + 360) % 360);
  // Perceived brightness on a 0 to 1 scale (lightness of the average luminance).
  return { avg: `#${hex(r)}${hex(g)}${hex(bl)}`, hue, lum: Math.cbrt(y / 64) };
}

/** Shrinks, measures and saves a new photo, then shows it. Throws when the file is not an image. */
export async function choosePhoto(file: File): Promise<void> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 2560 / bmp.width, 1600 / bmp.height);
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * scale));
  c.height = Math.max(1, Math.round(bmp.height * scale));
  c.getContext('2d')?.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', 0.82));
  if (!blob) throw new Error('could not encode');
  const meta = measure(c);
  await idb('readwrite', (s) => s.put(blob, KEY));
  if (url) URL.revokeObjectURL(url);
  url = '';
  setPhotoMeta(meta);
  await showPhoto();
  setSettings({ bg: 'photo' });
}
