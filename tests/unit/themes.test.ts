import { describe, expect, it } from 'vitest';
import { MAX_THEMES, PRESETS, readMine, readTheme, THEME_KEYS } from '../../src/ui/themes';

describe('themes', () => {
  it('has 12 presets with valid chip colors and names', () => {
    expect(PRESETS).toHaveLength(12);
    for (const [name, t, bg, acc] of PRESETS) {
      expect(name.length).toBeLessThanOrEqual(14);
      expect(bg).toMatch(/^#[0-9a-f]{6}$/);
      expect(acc).toMatch(/^#[0-9a-f]{6}$/);
      expect(Object.keys(readTheme(t)).sort()).toEqual([...THEME_KEYS].sort());
    }
  });
  it('a theme holds only look settings, checked', () => {
    const t = readTheme({ theme: 'glass', seed: 'nope', name: 'Rahat', search: false, bg: 'saturn' });
    expect(t).toMatchObject({ theme: 'glass', seed: '', bg: 'saturn' });
    expect('name' in t || 'search' in t).toBe(false);
  });
  it('your themes are capped and named', () => {
    const list = Array.from({ length: 20 }, (_, i) => ({ n: i ? '  x'.repeat(20) : '', t: { theme: 'glass' } }));
    const mine = readMine({ list: [...list, null] });
    expect(mine).toHaveLength(MAX_THEMES);
    expect(mine[0].n).toBe('Theme 1');
    expect(mine[1].n.length).toBeLessThanOrEqual(24);
    expect(readMine('junk')).toEqual([]);
  });
});
