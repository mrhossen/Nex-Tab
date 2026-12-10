// The code that talks to Wikimedia Commons, run against answers recorded from the live API on 4 December 2026.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATS, DEFAULTS } from '../../src/core/settings';

const state = vi.hoisted(() => ({ app: { s: {} as Record<string, unknown>, apply: () => {} }, potd: null as Record<string, unknown> | null, saved: [] as string[] }));
vi.mock('../../src/app', () => ({ app: state.app }));
vi.mock('../../src/save', () => ({ setPotd: (m: Record<string, unknown>) => (state.potd = m) }));
vi.mock('../../src/ui/photo', () => ({
  today: () => '2026-12-04',
  shrink: async (blob: Blob) => ({ blob, meta: { avg: '#336699', hue: 210, lum: 0.4 } }),
  putBlob: async (id: string) => void state.saved.push(id),
}));
import { ALL, by, byTitles, download, LICENCE, NONE, picked, refreshDaily, search, toPic } from '../../src/ui/commons';

const UTM = '?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail';
const meta = (name: string, artist: string, license = 'CC BY-SA 4.0', restrictions = '') => ({
  ObjectName: { value: name }, Artist: { value: artist }, LicenseShortName: { value: license }, Restrictions: { value: restrictions },
});
/** One page of an imageinfo answer, shaped as Commons sends it. */
const page = (title: string, w: number, h: number, width: number, x = meta(title.replace(/\.\w+$/, ''), 'Jo Doe'), host = 'https://thumb.wikimedia.org') => ({
  pageid: 1, ns: 6, title: 'File:' + title, imagerepository: 'local',
  imageinfo: [{
    size: 1, width: w, height: h, thumbwidth: width, thumbheight: Math.round((width * h) / w),
    thumburl: `${host}/wikipedia/commons/thumb/4/4b/${encodeURIComponent(title)}/${width}px-${encodeURIComponent(title)}${UTM}`,
    url: `https://upload.wikimedia.org/wikipedia/commons/4/4b/${encodeURIComponent(title)}`,
    descriptionurl: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(title.replace(/ /g, '_')),
    extmetadata: x,
  }],
});
// Today's picture of the day on 4 December 2026, as recorded.
const POTD = 'Norderney, Tonnenleger "Norden" -- 2025 -- 9137.jpg';
const RABICH = '<bdi><a href="https://www.wikidata.org/wiki/Q34788025" class="extiw" title="d:Q34788025"><span title="German photographer and mathematician">Dietmar Rabich</span></a></bdi>';
// An author field that holds a whole notice, as recorded for "Lift Seceda Gherdëina.jpg" (shortened in the middle).
const MORODER = '<table class="toccolours" style="width:100%"><tbody><tr class="plainlinks"><td><span typeof="mw:File"><a href="//commons.wikimedia.org/wiki/File:Emblem-camera.svg" class="mw-file-description"><img src="https://thumb.wikimedia.org/wikipedia/commons/thumb/4/48/Emblem-camera.svg/40px-Emblem-camera.svg.png" width="25" height="25"></a></span>  ' +
  '<a href="https://upload.wikimedia.org/wikipedia/commons/4/49/Lift_Seceda_Gherd%C3%ABina.jpg" class="internal">This Photo</a> was taken by <i><b><a href="//commons.wikimedia.org/wiki/User:Moroder" title="User:Moroder">Wolfgang Moroder</a></b></i>.</td>' +
  '<td align="right">Feel free to use my photos, but please mention me as the author and send me a <a class="external text" href="https://commons.wikimedia.org/w/index.php?title=User_talk:Moroder&amp;action=edit&amp;section=new">message</a>.</td></tr></tbody></table>' +
  '<div style="clear:both"><table><tbody><tr><td>This image is <b>not in the public domain</b>. Please respect the copyright protection. It may only be used according to the rules mentioned here.</td></tr></tbody></table></div>';

const asked: { url: URL; init?: RequestInit }[] = [];
/** Answers every request from a list of replies, in order, and notes what was asked. */
function answer(...replies: unknown[]): void {
  asked.length = 0;
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    asked.push({ url: new URL(url), init });
    const r = replies.shift();
    if (r instanceof Error) throw r;
    if (r instanceof Blob) return { ok: true, blob: async () => r };
    if (typeof r === 'number') return { ok: false, status: r };
    return { ok: true, json: async () => r };
  }));
}
beforeEach(() => {
  state.app.s = { ...DEFAULTS, potd: true };
  state.potd = null;
  state.saved = [];
  vi.stubGlobal('screen', { width: 1280 });
  vi.stubGlobal('devicePixelRatio', 1);
});

describe('reading a photo', () => {
  it('takes pictures from the two Wikimedia picture hosts and nowhere else', () => {
    expect(toPic(page('A.jpg', 4000, 2500, 330), LICENCE)?.src).toMatch(/^https:\/\/thumb\.wikimedia\.org\//);
    expect(toPic(page('A.jpg', 4000, 2500, 330, undefined, 'https://upload.wikimedia.org'), LICENCE)?.src).toMatch(/^https:\/\/upload\.wikimedia\.org\//);
    for (const host of ['https://thumb.wikimedia.org.example.com', 'http://thumb.wikimedia.org', 'https://example.com', '//thumb.wikimedia.org', 'data:text/html,']) {
      expect(toPic(page('A.jpg', 4000, 2500, 330, undefined, host), NONE)).toBeNull();
    }
    expect(toPic(undefined, NONE)).toBeNull();
    expect(toPic({ title: 'File:A.jpg', missing: true }, NONE)).toBeNull();
  });
  it('reads the credit as plain text, with a link to the photo on Commons', () => {
    const p = toPic(page(POTD, 6386, 3592, 1920, meta('Norderney, Tonnenleger "Norden" -- 2025 -- 9137', RABICH)), LICENCE)!;
    expect(p).toMatchObject({ t: POTD, w: 6386, h: 3592 });
    expect(p.credit).toEqual({
      title: 'Norderney, Tonnenleger "Norden" -- 2025 -- 9137', by: 'Dietmar Rabich', license: 'CC BY-SA 4.0',
      url: 'https://commons.wikimedia.org/wiki/File:Norderney%2C_Tonnenleger_%22Norden%22_--_2025_--_9137.jpg',
    });
    // No title on Commons: the file name without its ending. A page address from anywhere else is replaced.
    const q = page('Green Hills.jpg', 4000, 2500, 330, meta('', '<a href="//x">Jo <b>Doe</b></a><img src=x onerror=alert(1)>'));
    q.imageinfo[0].descriptionurl = 'https://example.com/steal';
    expect(toPic(q, LICENCE)!.credit).toEqual({ title: 'Green Hills', by: 'Jo Doe', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File%3AGreen%20Hills.jpg' });
  });
  it('uses the user name when the author field holds a long notice', () => {
    expect(by(MORODER)).toBe('Wolfgang Moroder');
    expect(by('<a href="//commons.wikimedia.org/wiki/User:Saffron_Blaze" title="User:Saffron Blaze">Saffron Blaze</a>')).toBe('Saffron Blaze');
    expect(by('x'.repeat(200))).toBe('x'.repeat(57) + '…');
    expect(by(undefined)).toBe('');
  });
  it('allows only public domain, CC0, CC BY and CC BY-SA, with no restrictions', () => {
    const ok = (license: string, restrictions = '') => !!toPic(page('A.jpg', 4000, 2500, 330, meta('A', 'B', license, restrictions)), LICENCE);
    for (const l of ['Public domain', 'CC0', 'CC BY 2.0', 'CC BY 4.0', 'CC BY-SA 3.0', 'CC BY-SA 3.0 de', 'CC BY-SA 2.0 de', 'CC BY 2.5 au', 'CC BY-SA 3.0 at']) expect(ok(l), l).toBe(true);
    for (const l of ['', 'GFDL', 'CC BY-NC 2.0', 'CC BY-NC-SA 4.0', 'CC BY-ND 2.0', 'Copyrighted free use', 'FAL', 'CC BY-SA 4.0 or later, see page']) expect(ok(l), l).toBe(false);
    expect(ok('CC BY 4.0', 'personality')).toBe(false);
    // The picture of the day is shown as Commons chose it.
    expect(toPic(page('A.jpg', 4000, 2500, 330, meta('A', 'B', 'GFDL')), NONE)).not.toBeNull();
  });
  it('asks for wallpaper size and shape in live results', () => {
    const ok = (w: number, h: number) => !!toPic(page('A.jpg', w, h, 330), ALL);
    expect([ok(3439, 2292), ok(4208, 2243), ok(2560, 1440)]).toEqual([true, true, true]);
    // A very wide panorama, a tall photo and a small one.
    expect([ok(9242, 1638), ok(3000, 4000), ok(1920, 1080)]).toEqual([false, false, false]);
  });
});

describe('asking Commons', () => {
  it('asks for photos by name in one request, with no cookies and no referrer, and keeps the order asked for', async () => {
    answer({ batchcomplete: true, query: { pages: [page('C.jpg', 4000, 2500, 330), page('A.jpg', 4000, 2500, 330), page('B.jpg', 4000, 2500, 330, meta('B', 'x', 'CC BY-NC 2.0'))] } });
    const pics = await byTitles(['A.jpg', 'B.jpg', 'C.jpg', 'Gone.jpg']);
    expect(pics.map((p) => p.t)).toEqual(['A.jpg', 'C.jpg']);
    expect(asked).toHaveLength(1);
    const { url, init } = asked[0];
    expect(url.origin + url.pathname).toBe('https://commons.wikimedia.org/w/api.php');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ origin: '*', format: 'json', action: 'query', prop: 'imageinfo', iiurlwidth: '330', titles: 'File:A.jpg|File:B.jpg|File:C.jpg|File:Gone.jpg' });
    expect(init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
  });
  it('searches in a new order for More from Wikimedia, and by best match for the search box', async () => {
    const pages = [{ ...page('Skyline Frankfurt 2011-01.jpg', 3439, 2292, 330), index: 3 }, { ...page('Rapperswil SG Panorama Februar 2011.jpg', 9242, 1638, 330), index: 2 }, { ...page('Gloucester Docks at Night.jpeg', 4208, 2243, 330), index: 1 }];
    answer({ batchcomplete: true, continue: { gsroffset: 3, continue: 'gsroffset||' }, query: { pages } });
    expect((await search('incategory:"Featured pictures of cityscapes"', true)).map((p) => p.t)).toEqual(['Gloucester Docks at Night.jpeg', 'Skyline Frankfurt 2011-01.jpg']);
    expect(Object.fromEntries(asked[0].url.searchParams)).toMatchObject({
      generator: 'search', gsrnamespace: '6', gsrsort: 'random', gsrsearch: 'incategory:"Featured pictures of cityscapes" filetype:bitmap filemime:image/jpeg filew:>2559 fileh:>1439',
    });
    // Nothing found: Commons sends no list at all.
    answer({ batchcomplete: true });
    expect(await search('haswbstatement:P6731=Q63348049 zzqqxx')).toEqual([]);
    expect(asked[0].url.searchParams.has('gsrsort')).toBe(false);
  });
  it('fails loudly when Commons cannot be reached or refuses, so the browser can offer Try again', async () => {
    answer(new TypeError('Failed to fetch'));
    await expect(byTitles(['A.jpg'])).rejects.toThrow();
    answer(503);
    await expect(search('x')).rejects.toThrow('503');
    answer({ error: { code: 'cirrussearch-too-busy-error' } });
    await expect(search('deepcat:"Featured pictures of paintings"', true)).rejects.toThrow('too-busy');
  });
  it('downloads a photo at a width Commons makes: 1920, or 3840 on a larger screen', async () => {
    const img = new Blob(['x'], { type: 'image/jpeg' });
    answer({ query: { pages: [page('A.jpg', 6386, 3592, 1920)] } }, img);
    expect((await download('A.jpg')).blob).toBe(img);
    expect(asked[0].url.searchParams.get('iiurlwidth')).toBe('1920');
    expect(asked[1].url.href).toBe(`https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/A.jpg/1920px-A.jpg${UTM}`);
    expect(asked[1].init).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    vi.stubGlobal('devicePixelRatio', 2);
    answer({ query: { pages: [page('A.jpg', 6386, 3592, 3840)] } }, img);
    await download('A.jpg');
    expect(asked[0].url.searchParams.get('iiurlwidth')).toBe('3840');
    // A photo that has lost its free licence is not downloaded.
    answer({ query: { pages: [page('A.jpg', 6386, 3592, 1920, meta('A', 'B', 'CC BY-NC 2.0'))] } });
    await expect(download('A.jpg')).rejects.toThrow();
    expect(asked).toHaveLength(1);
  });
});

describe('picked photos', () => {
  it('has 24 file names for each of the 12 categories, with no photo twice', async () => {
    const all: string[] = [];
    for (const [cat] of CATS) {
      const list = await picked(cat);
      expect(list, cat).toHaveLength(24);
      for (const t of list) expect(t, cat).toMatch(/^[^:/|#<>[\]{}_]+\.(jpg|jpeg)$/i);
      all.push(...list);
    }
    expect(new Set(all).size).toBe(288);
  });
});

describe('daily photo', () => {
  const img = new Blob(['x'], { type: 'image/jpeg' });
  it("downloads Wikimedia's picture of the day in three requests and keeps its credit", async () => {
    answer({ expandtemplates: { wikitext: POTD } }, { batchcomplete: true, query: { pages: [page(POTD, 6386, 3592, 1920, meta('Norderney, Tonnenleger "Norden" -- 2025 -- 9137', RABICH))] } }, img);
    await refreshDaily();
    expect(asked).toHaveLength(3);
    expect(Object.fromEntries(asked[0].url.searchParams)).toMatchObject({ action: 'expandtemplates', text: '{{Potd/2026-12-04}}' });
    expect(asked[1].url.searchParams.get('titles')).toBe('File:' + POTD);
    expect(asked[2].url.hostname).toBe('thumb.wikimedia.org');
    expect(state.saved).toEqual(['potd']);
    expect(state.potd).toMatchObject({ id: 'potd', day: '2026-12-04', avg: '#336699', credit: { by: 'Dietmar Rabich', license: 'CC BY-SA 4.0' } });
    expect(state.potd).not.toHaveProperty('cat');
  });
  it('takes one photo a day from a category, in two requests', async () => {
    state.app.s = { ...DEFAULTS, potd: true, daily: 'space' };
    const list = await picked('space'), file = list[Math.floor(Date.now() / 864e5) % 24];
    answer({ query: { pages: [page(file, 5000, 3000, 1920)] } }, img);
    await refreshDaily();
    expect(asked).toHaveLength(2);
    expect(asked[0].url.searchParams.get('titles')).toBe('File:' + file);
    expect(state.potd).toMatchObject({ id: 'potd', day: '2026-12-04', cat: 'space' });
  });
  it('keeps the photo it has when Commons cannot be reached, and asks nothing while Daily photo is off', async () => {
    answer(new TypeError('Failed to fetch'));
    await refreshDaily();
    expect(state.potd).toBeNull();
    expect(state.saved).toEqual([]);
    state.app.s = { ...DEFAULTS, potd: false };
    answer();
    await refreshDaily();
    expect(asked).toHaveLength(0);
  });
});
