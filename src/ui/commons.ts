// Free photos from Wikimedia Commons. This is the only wallpaper file that goes online, and it loads only
// for a daily photo or the photo browser. It asks the Commons API (commons.wikimedia.org) about photos and
// downloads pictures from the two hosts Commons serves them from. Requests carry no cookies and no
// referrer. Commons sees the computer's IP address, as any website would, and nothing else of yours.
import { app } from '../app';
import { setPotd } from '../save';
import { COMMONS, type Credit } from '../core/paint';
import type { Cat } from '../core/settings';
import { offline } from '../core/flags';
import { putBlob, shrink, today } from './photo';

const API = COMMONS + 'w/api.php?format=json&formatversion=2&origin=*&';
/** Pictures come from these two hosts only. An address is always one Commons gave, never one built here. */
const PIC_HOSTS = ['https://upload.wikimedia.org/', 'https://thumb.wikimedia.org/'];
const OPTS: RequestInit = { credentials: 'omit', referrerPolicy: 'no-referrer' };
/** Licences that allow free use with a credit: public domain, CC0, CC BY and CC BY-SA. */
const FREE = /^(Public domain|PD|CC0|CC BY(-SA)? [1-4]\.\d( [a-z-]{2,5})?)$/i;
/** How strictly a photo is checked: not at all (the picture of the day), its licence, or its licence, size and shape. */
export const NONE = 0, LICENCE = 1, ALL = 2;
type Check = typeof NONE | typeof LICENCE | typeof ALL;

/** One photo on Commons: its file name, a picture address at the width asked for, its size and its credit. */
export interface Pic { t: string; src: string; w: number; h: number; credit: Credit }

const body = (html: unknown) => new DOMParser().parseFromString(String(html ?? ''), 'text/html').body;
const text = (html: unknown) => (body(html).textContent ?? '').replace(/\s+/g, ' ').trim();
/** The author as plain text. Some authors fill the field with a long notice: then their user name is used. */
export function by(html: unknown): string {
  const t = text(html);
  if (t.length <= 60) return t;
  return (body(html).querySelector('a[href*="User:"]')?.textContent ?? '').trim().slice(0, 60) || t.slice(0, 57) + '…';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- the Commons reply is checked field by field below
type Reply = Record<string, any>;
async function getJson(query: Record<string, string>): Promise<Reply> {
  if (offline()) throw new Error('offline');
  const r = await fetch(API + new URLSearchParams(query), OPTS);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
}

/** Reads one page of a reply. Returns null when the photo fails the checks or its address is not a Commons one. */
export function toPic(page: Reply | undefined, check: Check): Pic | null {
  const i = page?.imageinfo?.[0], x = i?.extmetadata ?? {}, src = String(i?.thumburl || i?.url || '');
  if (!i || !PIC_HOSTS.some((h) => src.startsWith(h))) return null;
  const license = text(x.LicenseShortName?.value), w = Number(i.width) || 0, h = Number(i.height) || 0;
  if (check && (!FREE.test(license) || text(x.Restrictions?.value))) return null;
  if (check === ALL && (w < 2560 || h < 1440 || w / h < 1.3 || w / h > 2.2)) return null;
  const t = String(page!.title ?? '').replace(/^File:/, ''), url = String(i.descriptionurl || '');
  return {
    t, src, w, h,
    credit: {
      title: (text(x.ObjectName?.value) || t.replace(/\.\w+$/, '')).slice(0, 120), by: by(x.Artist?.value), license: license.slice(0, 40),
      url: url.startsWith(COMMONS) ? url.slice(0, 400) : COMMONS + 'wiki/' + encodeURIComponent('File:' + t),
    },
  };
}

const INFO = { action: 'query', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiextmetadatafilter: 'ObjectName|Artist|LicenseShortName|Restrictions' };
/** Commons makes pictures at a few fixed widths. 330 is the small one for the browser's grid. */
export const SMALL = 330;
const big = () => (screen.width * devicePixelRatio > 1920 ? 3840 : 1920);

/** Photos by file name, in the order asked for. Ones that are gone or fail the check are left out. */
export async function byTitles(titles: string[], width = SMALL, check: Check = LICENCE): Promise<Pic[]> {
  const pages: Reply[] = (await getJson({ ...INFO, iiurlwidth: String(width), titles: titles.map((t) => 'File:' + t).join('|') })).query?.pages ?? [];
  const map = new Map(pages.map((p) => [String(p.title), p]));
  return titles.map((t) => toPic(map.get('File:' + t) ?? (titles.length === 1 ? pages[0] : undefined), check)).filter((p): p is Pic => !!p);
}

/** Wallpaper-size JPEG photos. Words typed into the browser's search box go to Commons through here. */
const SIZE = ' filetype:bitmap filemime:image/jpeg filew:>2559 fileh:>1439';
/** Up to 50 photos that match a Commons search, best match first, or in a new order each time with `random`. */
export async function search(query: string, random = false): Promise<Pic[]> {
  const r = await getJson({ ...INFO, iiurlwidth: String(SMALL), generator: 'search', gsrnamespace: '6', gsrlimit: '50', gsrsearch: query + SIZE, ...(random ? { gsrsort: 'random' } : {}) });
  if (r.error) throw new Error(String(r.error.code));
  const pages: Reply[] = r.query?.pages ?? [];
  return pages.sort((a, b) => a.index - b.index).map((p) => toPic(p, ALL)).filter((p): p is Pic => !!p);
}

/** Downloads a photo at screen size: asks Commons for the address at a fixed width, then fetches it. */
export async function download(title: string, check: Check = LICENCE): Promise<{ blob: Blob; credit: Credit }> {
  const pic = (await byTitles([title], big(), check))[0];
  if (!pic) throw new Error('not usable');
  if (offline()) throw new Error('offline');
  const r = await fetch(pic.src, OPTS);
  if (!r.ok) throw new Error(String(r.status));
  return { blob: await r.blob(), credit: pic.credit };
}

/** The 24 photos picked by hand for a category: file names only, one small file per category. */
const LISTS = import.meta.glob<{ default: string[] }>('../photos/pl-*.ts');
export const picked = async (cat: Cat): Promise<string[]> => (await LISTS[`../photos/pl-${cat}.ts`]()).default;

/* ---------- Daily photo ----------
   Wikimedia's picture of the day, or one photo a day from a category's picked list. One small request and
   one picture, at most once a day, and only while Daily photo is on. Offline, yesterday's photo stays. */
let busy = false;
export async function refreshDaily(): Promise<void> {
  if (busy || !app.s.potd) return;
  busy = true;
  const day = today(), cat = app.s.daily;
  try {
    let file: string;
    if (cat) {
      const list = await picked(cat);
      file = list[Math.floor(Date.now() / 864e5) % list.length];
    } else {
      file = text((await getJson({ action: 'expandtemplates', prop: 'wikitext', text: `{{Potd/${day}}}` })).expandtemplates?.wikitext);
      if (!file || file.length > 240) throw new Error('no photo today');
    }
    const got = await download(file, cat ? LICENCE : NONE);
    const { blob, meta } = await shrink(got.blob);
    await putBlob('potd', blob);
    setPotd({ id: 'potd', day, ...(cat ? { cat } : {}), ...meta, credit: got.credit });
    app.apply();
  } catch (e) {
    console.info('Nex Tab: the daily photo is not available right now', e);
  } finally {
    busy = false;
  }
}
