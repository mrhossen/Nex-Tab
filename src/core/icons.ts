// Icons the person uploads for a bookmark. Each one is shrunk to 128 x 128 and kept in
// chrome.storage.local on this device: sync storage is too small for images. The bookmark itself
// (which does sync) only carries the icon's id, so another computer shows the site icon or letter.

export const ICON_ID_RE = /^[a-z0-9]{8}$/;
const keyOf = (id: string) => 'ic_' + id;

export const newIconId = (): string => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => (b % 36).toString(36)).join('');

export async function getIcons(ids: string[]): Promise<Record<string, string>> {
  if (!ids.length) return {};
  try {
    const got = await chrome.storage.local.get(ids.map(keyOf));
    const out: Record<string, string> = {};
    for (const id of ids) {
      const v = got[keyOf(id)];
      if (typeof v === 'string') out[id] = v;
    }
    return out;
  } catch {
    return {};
  }
}

export const putIcon = (id: string, dataUrl: string): Promise<void> => chrome.storage.local.set({ [keyOf(id)]: dataUrl });
export const dropIcon = (id: string): Promise<void> => chrome.storage.local.remove(keyOf(id)).catch(() => {});

/** Calls back with the ids of icons added, changed or removed in another tab on this device. */
export function onIconChange(fn: (ids: string[]) => void): void {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const ids = Object.keys(changes).filter((k) => k.startsWith('ic_')).map((k) => k.slice(3));
    if (ids.length) fn(ids);
  });
}

/** Crops the image to a centered square and shrinks it to 128 x 128. Throws when it is not an image. */
export async function shrinkIcon(file: Blob): Promise<string> {
  const url = URL.createObjectURL(file); // an <img> also reads SVG, which createImageBitmap does not
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const w = img.naturalWidth || 128, h = img.naturalHeight || 128, side = Math.min(w, h);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const ctx = c.getContext('2d');
    if (!ctx) throw new Error('no canvas');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, (w - side) / 2, (h - side) / 2, side, side, 0, 0, 128, 128);
    const webp = c.toDataURL('image/webp', 0.9);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
