import { describe, expect, it } from 'vitest';
import { BGS, DEFAULTS, greeting, isScene, periodOf, readSettings } from '../../src/core/settings';
import { decodeLook, encodeLook } from '../../src/core/look';
import { cleanItems, hueOf, inkOn, nameFor, readSets, siteSearchUrl } from '../../src/core/bookmarks';

describe('readSettings', () => {
  it('fills in defaults for anything missing or broken', () => {
    expect(readSettings(null)).toEqual(DEFAULTS);
    expect(readSettings('nope')).toEqual(DEFAULTS);
    expect(readSettings([1, 2])).toEqual(DEFAULTS);
  });
  it('keeps valid values and drops invalid ones', () => {
    const s = readSettings({ theme: 'glass', scheme: 'purple', dim: 99, wall: 4, bg: 'aurora', search: 'yes', zen: true });
    expect(s.theme).toBe('glass');
    expect(s.scheme).toBe('auto');
    expect(s.dim).toBe(60);
    expect(s.wall).toBe('4');
    expect(s.bg).toBe('aurora');
    expect(s.search).toBe(true);
    expect(s.zen).toBe(true);
  });
  it('reads the current page as one of the six bookmark lists', () => {
    expect(readSettings({ set: 5 }).set).toBe(5);
    expect(readSettings({ set: 6 }).set).toBe(0);
    expect(readSettings({ set: 1.5 }).set).toBe(0);
  });
});

describe('backgrounds and colors', () => {
  it('takes the 12 palettes and falls back to Glow for a removed background', () => {
    expect(readSettings({ wall: '12' }).wall).toBe('12');
    expect(readSettings({ wall: 13 }).wall).toBe('1');
    expect(readSettings({ bg: 'dunes' }).bg).toBe('glow');
    expect(readSettings({ bg: 'plain' }).bg).toBe('plain');
    expect(readSettings({ bg: 'nebula' }).bg).toBe('nebula');
  });
  it('keeps the first eight backgrounds in place and marks the 20 scenes', () => {
    expect(BGS.slice(0, 8).map(([v]) => v)).toEqual(['glow', 'swirl', 'aurora', 'bokeh', 'plain', 'gradient', 'halo', 'photo']);
    expect(BGS.filter(([v]) => isScene(v))).toHaveLength(20);
    expect(isScene('photo') || isScene('glow') || isScene('nope')).toBe(false);
    const code = encodeLook(readSettings({ theme: 'glass', bg: 'stars' }));
    expect(decodeLook(code)?.bg).toBe('stars');
  });
  it('takes the extra large size and 4 to 6 columns', () => {
    expect(DEFAULTS.bmCols).toBe('6');
    expect(readSettings({ bmSize: 'xl', bmCols: '4' })).toMatchObject({ bmSize: 'xl', bmCols: '4' });
    expect(readSettings({ bmCols: '9' }).bmCols).toBe('6');
  });
});

describe('time of day', () => {
  it.each([[5, 'morning'], [10, 'morning'], [11, 'day'], [16, 'day'], [17, 'evening'], [20, 'evening'], [21, 'night'], [0, 'night'], [4, 'night']])(
    'hour %i is %s',
    (h, p) => expect(periodOf(h)).toBe(p),
  );
});

describe('look code', () => {
  it('round-trips every look setting', () => {
    const s = readSettings({ theme: 'glass', scheme: 'dark', bg: 'halo', wall: '5', tod: true, strength: 'strong', dim: 42, bmShape: 'pill', bmSize: 'l', bmFill: 'solid', bmIcon: 'letter', bmLabels: false });
    const code = encodeLook(s);
    expect(code).toMatch(/^NX1-[0-9A-Z]{14}$/);
    expect(decodeLook(code)).toEqual({
      theme: 'glass', scheme: 'dark', bg: 'halo', wall: '5', tod: true, strength: 'strong', dim: 42,
      bmShape: 'pill', bmSize: 'l', bmFill: 'solid', bmIcon: 'letter', bmLabels: false,
    });
    expect(decodeLook(code.toLowerCase())).not.toBeNull();
    expect(decodeLook(encodeLook(readSettings({ theme: 'glass', wall: '12' })))?.wall).toBe('12');
  });
  it('refuses a code with a wrong check character or bad values', () => {
    const code = encodeLook(DEFAULTS);
    const bad = code.slice(0, -1) + (code.endsWith('0') ? '1' : '0');
    expect(decodeLook(bad)).toBeNull();
    expect(decodeLook('NX1-ZZZZZZZZZZZZZZ')).toBeNull();
    expect(decodeLook('hello')).toBeNull();
  });
});

describe('bookmarks', () => {
  it('keeps only web addresses, at most 12, with valid shortcuts', () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ name: 'S' + i, url: `https://s${i}.example.com` }));
    expect(cleanItems(many)).toHaveLength(12);
    expect(cleanItems([{ name: 'z', url: 'https://z.com', bg: '#FF0000', sc: 134 }, { name: 'w', url: 'https://w.com', bg: 'red', sc: 100 }, { name: 'v', url: 'https://v.com', sc: 999 }])).toEqual([
      { name: 'z', url: 'https://z.com', bg: '#ff0000', sc: 130 }, { name: 'w', url: 'https://w.com' }, { name: 'v', url: 'https://v.com', sc: 150 },
    ]);
    expect(inkOn('#ffffff')).toBe('#111318');
    expect(inkOn('#111827')).toBe('#ffffff');
    expect(cleanItems([{ name: 'x', url: 'javascript:alert(1)' }, { name: 'y', url: 'https://y.com', key: 'BAD KEY' }])).toEqual([{ name: 'y', url: 'https://y.com' }]);
  });
  it('always gives six named lists', () => {
    const sets = readSets([{ name: '  Work stuff and more  ', items: [] }]);
    expect(sets.map((s) => s.name)).toEqual(['Work stuff a', 'Work', 'Play', 'Page 4', 'Page 5', 'Page 6']);
  });
  it('names a site from its address', () => {
    expect(nameFor('https://github.com')).toBe('Github');
    expect(nameFor('https://mail.google.com')).toBe('Google');
    expect(nameFor('https://www.bbc.co.uk')).toBe('Bbc');
  });
  it('gives each site a stable color', () => {
    expect(hueOf('github.com')).toBe(hueOf('github.com'));
    expect(hueOf('github.com') % 30).toBe(10);
  });
  it('opens a site search only for sites in the table', () => {
    expect(siteSearchUrl('https://www.youtube.com', 'lofi beats')).toBe('https://www.youtube.com/results?search_query=lofi%20beats');
    expect(siteSearchUrl('https://bn.wikipedia.org', 'x')).toBe('https://bn.wikipedia.org/w/index.php?search=x');
    expect(siteSearchUrl('https://google.com', 'x')).toBeNull();
    expect(siteSearchUrl('https://blog.example.com', 'x')).toBeNull();
  });
});

describe('welcome message', () => {
  it.each([[5, 'Good morning'], [11, 'Good morning'], [12, 'Good afternoon'], [16, 'Good afternoon'], [17, 'Good evening'], [23, 'Good evening'], [0, 'Good night'], [2, 'Good night'], [4, 'Good night']])(
    'hour %i says %s',
    (h, text) => expect(greeting(h, '')).toBe(text),
  );
  it('adds the name when there is one', () => {
    expect(greeting(8, 'Rahat')).toBe('Good morning, Rahat');
  });
  it('keeps the text size between 60% and 200%, in steps of 5', () => {
    expect(DEFAULTS.greetSize).toBe(100);
    expect(readSettings({ greetSize: 300 }).greetSize).toBe(200);
    expect(readSettings({ greetSize: 200 }).greetSize).toBe(200);
    expect(DEFAULTS.greetFont).toBe('system');
    expect(readSettings({ greetFont: 'serif' }).greetFont).toBe('serif');
    expect(readSettings({ greetFont: 'comic' }).greetFont).toBe('system');
    expect(readSettings({ greetFont: 'vibes' }).greetFont).toBe('vibes');
    expect(DEFAULTS.pageSize).toBe('auto');
    expect(readSettings({ pageSize: 'xwide' }).pageSize).toBe('xwide');
    expect(readSettings({ pageSize: 'giant' }).pageSize).toBe('auto');
    expect(readSettings({ greetSize: 10 }).greetSize).toBe(60);
    expect(readSettings({ greetSize: 123 }).greetSize).toBe(125);
    expect(readSettings({ greetSize: 'big' }).greetSize).toBe(100);
  });
  it('tidies the saved name', () => {
    expect(readSettings({ name: '   Rahat    Hossen  ' }).name).toBe('Rahat Hossen');
    expect(readSettings({ name: 42 }).name).toBe('');
  });
});

describe('dock settings', () => {
  it('start off, and bad values fall back to the defaults', () => {
    const s = readSettings({ dockSize: 'huge', dockShelf: 'bar', dockShape: 'pill', dockMag: 'yes' });
    expect(s.dock).toBe(false);
    expect(s.dockSize).toBe('m');
    expect(s.dockShelf).toBe('bar');
    expect(s.dockShape).toBe('match');
    expect(s.dockMag).toBe(true);
    expect(s.dockPos).toBe('bottom');
    expect(readSettings({ dockPos: 'top' }).dockPos).toBe('top');
    expect(readSettings({ dockPos: 'left' }).dockPos).toBe('bottom');
  });
});

describe('page layout', () => {
  it('cleans a saved custom layout', async () => {
    const { cleanLayout, LAYOUTS } = await import('../../src/core/layout');
    const lay = cleanLayout({ greet: { x: 0.2, y: 2, w: 900 }, search: { x: 'a', y: 0.1, w: 5000 }, bm: null });
    expect(lay.greet).toEqual({ x: 0.2, y: 0.3, w: 0 });
    expect(lay.search).toEqual({ x: 0.5, y: 0.1, w: 640 });
    expect(lay.bm).toEqual({ x: 0.5, y: 0.58, w: 640 });
    expect(cleanLayout(LAYOUTS.top)).toEqual(LAYOUTS.top);
    expect(readSettings({ layout: 'diagonal' }).layout).toBe('col');
  });
});
