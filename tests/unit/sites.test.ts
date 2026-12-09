import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cleanItems } from '../../src/core/bookmarks';
import { SITES } from '../../src/sites/data';
import { siteOf } from '../../src/sites/sitelist';

describe('ready-made site icons', () => {
  it('finds a site by its address, with or without www or another first word', () => {
    expect(siteOf('https://github.com/mrhossen')).toEqual({ si: 'github', bg: '#181717' });
    expect(siteOf('https://www.youtube.com/watch?v=1')?.si).toBe('youtube');
    expect(siteOf('https://m.youtube.com')?.si).toBe('youtube');
    expect(siteOf('https://mail.google.com/mail/u/0')?.si).toBe('gmail');
    expect(siteOf('https://google.com')?.si).toBe('google');
  });
  it('offers nothing for a site that is not in the list, or for text that is no address', () => {
    expect(siteOf('https://alpha.example.com')).toBeUndefined();
    expect(siteOf('https://notgithub.com')).toBeUndefined();
    expect(siteOf('github')).toBeUndefined();
    expect(siteOf('')).toBeUndefined();
  });
  it('has one drawing file for every site in the list, and no file without a site', () => {
    const names = SITES.split('\n').map((l) => l.split(' ')).map(([host, si]) => si || host.split('.')[0]);
    for (const n of names) expect(existsSync(`public/sites/${n}.svg`), n).toBe(true);
    expect(readdirSync('public/sites').sort()).toEqual([...new Set(names)].map((n) => n + '.svg').sort());
  });
  it('ships each drawing as one plain path, with nothing that could run or load', () => {
    for (const f of readdirSync('public/sites')) {
      expect(readFileSync('public/sites/' + f, 'utf8'), f).toMatch(/^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24"><path d="[-\d\sa-zA-Z.,]+"\/><\/svg>$/);
    }
  });
  it('keeps a ready-made icon name on a bookmark and drops one that is not a plain name', () => {
    expect(cleanItems([{ name: 'a', url: 'https://github.com', si: 'github' }, { name: 'b', url: 'https://b.com', si: '../x' }, { name: 'c', url: 'https://c.com', si: 5 }])).toEqual([
      { name: 'a', url: 'https://github.com', si: 'github' },
      { name: 'b', url: 'https://b.com' },
      { name: 'c', url: 'https://c.com' },
    ]);
  });
});
