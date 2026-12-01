// Site icons come from Chrome's own icon store through the favicon permission. It is local, so it makes
// no network request. Chrome only knows icons for sites opened in this browser, and returns a generic
// globe for the rest. We compare each icon with the one Chrome returns for an address that can't exist,
// and keep the letter when they match.

export const faviconUrl = (pageUrl: string, size = 64): string => {
  const u = new URL(chrome.runtime.getURL('/_favicon/'));
  u.searchParams.set('pageUrl', pageUrl);
  u.searchParams.set('size', String(size));
  return u.href;
};

const SIDE = 16;
function fingerprint(img: HTMLImageElement): string {
  const c = document.createElement('canvas');
  c.width = c.height = SIDE;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return '';
  ctx.drawImage(img, 0, 0, SIDE, SIDE);
  const d = ctx.getImageData(0, 0, SIDE, SIDE).data;
  let out = '';
  // Coarse buckets, so tiny scaling differences still match.
  for (let i = 0; i < d.length; i += 4) out += ((d[i] >> 5) * 64 + (d[i + 1] >> 5) * 8 + (d[i + 2] >> 5)).toString(36) + (d[i + 3] >> 6);
  return out;
}

const load = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });

let generic: Promise<string> | null = null;
const genericPrint = (): Promise<string> =>
  (generic ??= load(faviconUrl('https://nexchrome-no-such-site.invalid/'))
    .then(fingerprint)
    .catch(() => ''));

/** Resolves true when the loaded icon is the site's own, false when it is Chrome's generic one. */
export async function isRealIcon(img: HTMLImageElement): Promise<boolean> {
  try {
    await img.decode();
  } catch {
    return false;
  }
  const g = await genericPrint();
  try {
    return !g || fingerprint(img) !== g;
  } catch {
    return true;
  }
}
