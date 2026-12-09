import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleanItems } from '../../src/core/bookmarks';
import { SITES } from '../../src/sites/data';
import { GROUPS, siteOf } from '../../src/sites/sitelist';

describe('ready-made site icons', () => {
  it('finds a site by its address, with or without www or another first word', () => {
    expect(siteOf('https://github.com/mrhossen')).toEqual({ name: 'GitHub', host: 'github.com', si: 'github', bg: '#181717' });
    expect(siteOf('https://pagespeed.web.dev/')?.si).toBe('pagespeedinsights');
    expect(siteOf('https://www.youtube.com/watch?v=1')?.si).toBe('youtube');
    expect(siteOf('https://m.youtube.com')?.si).toBe('youtube');
    expect(siteOf('https://mail.google.com/mail/u/0')?.si).toBe('gmail');
    expect(siteOf('https://google.com')?.si).toBe('google');
  });
  it('offers nothing for a site that is not in the list, or for text that is no address', () => {
    expect(siteOf('https://alpha.example.com')).toBeUndefined();
    expect(siteOf('https://notgithub.com')).toBeUndefined();
    expect(siteOf('github')).toBeUndefined();
    // In the list, but with no drawing: nothing to offer as an icon.
    expect(siteOf('https://tinypng.com')).toBeUndefined();
    expect(siteOf('')).toBeUndefined();
  });
  it('has one drawing file for every site in the list, and no file without a site', () => {
    const names = GROUPS.flatMap(([, sites]) => sites).flatMap((s) => (s.si ? [s.si] : []));
    expect(names.length).toBeGreaterThan(180);
    const file = (n: string) => (n.includes('.') ? n : n + '.svg');
    for (const n of names) expect(existsSync('public/sites/' + file(n)), n).toBe(true);
    expect(readdirSync('public/sites').sort()).toEqual([...new Set(names)].map(file).sort());
  });
  it('ships each drawing as one plain path, with nothing that could run or load', () => {
    for (const f of readdirSync('public/sites').filter((f) => f.endsWith('.svg'))) {
      expect(readFileSync('public/sites/' + f, 'utf8'), f).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24"><path d="[-\d\sa-zA-Z.,]+"\/><\/svg>$/);
    }
  });
  it('lists every site once, in named groups, with a name and a plain host', () => {
    const all = GROUPS.flatMap(([, sites]) => sites);
    expect(GROUPS.map(([name]) => name)).toEqual(['Everyday', 'Social and chat', 'AI', 'Video and music', 'Shopping', 'Work', 'Developer', 'Design', 'Freelance and jobs', 'Learning', 'News and reading', 'Money and travel', 'Games and sport', 'Bangladesh']);
    expect(all.length).toBe(SITES.split('\n').length - GROUPS.length);
    expect(new Set(all.map((s) => s.host)).size).toBe(all.length);
    for (const s of all) {
      expect(s.name.length, s.host).toBeGreaterThan(0);
      expect(s.name.length, s.host).toBeLessThanOrEqual(24);
      expect(s.host, s.host).toMatch(/^[a-z0-9.-]+(\/[a-z0-9/-]+)?$/);
      // A drawing comes with the site's color; a site's own logo (a picture file) has none.
      expect(!!s.si && !s.si.includes('.'), s.host).toBe(!!s.bg);
    }
    const find = (host: string) => all.find((s) => s.host === host);
    expect(find('youtube.com')).toEqual({ name: 'YouTube', host: 'youtube.com', si: 'youtube', bg: '#ff0000' });
    expect(find('google.com')?.name).toBe('Google');
    expect(find('verpex.com')).toEqual({ name: 'Verpex', host: 'verpex.com' });
    expect(find('tinypng.com')).toEqual({ name: 'TinyPNG', host: 'tinypng.com' });
    // Download sites stay out of the list (Rahat, 9 December 2026).
    expect(all.some((s) => /torrent/.test(s.host))).toBe(false);
    expect(find('tagmanager.google.com')).toEqual({ name: 'Google Tag Manager', host: 'tagmanager.google.com', si: 'googletagmanager', bg: '#246fdb' });
    expect(find('hostinger.com')).toEqual({ name: 'Hostinger', host: 'hostinger.com', si: 'hostinger', bg: '#673de6' });
    expect(find('toggl.com')).toEqual({ name: 'Toggl', host: 'toggl.com', si: 'toggl', bg: '#ffde91' });
    expect(find('siteground.com')).toEqual({ name: 'SiteGround', host: 'siteground.com' });
  });
  it('keeps a ready-made icon name on a bookmark and drops one that is not a plain name', () => {
    expect(cleanItems([{ name: 'a', url: 'https://github.com', si: 'github' }, { name: 'b', url: 'https://b.com', si: '../x' }, { name: 'c', url: 'https://c.com', si: 5 }, { name: 'd', url: 'https://d.com', si: 'logo.png' }, { name: 'e', url: 'https://e.com', si: 'logo.svg' }])).toEqual([
      { name: 'a', url: 'https://github.com', si: 'github' },
      { name: 'b', url: 'https://b.com' },
      { name: 'c', url: 'https://c.com' },
      { name: 'd', url: 'https://d.com', si: 'logo.png' },
      { name: 'e', url: 'https://e.com' },
    ]);
  });
});
