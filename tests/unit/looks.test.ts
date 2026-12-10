import { describe, expect, it } from 'vitest';
import { decodeLook, encodeLook } from '../../src/core/look';
import { LOOKS } from '../../src/core/looks';
import { DEFAULTS, isScene, readSettings } from '../../src/core/settings';

// The audit measures these backgrounds in every palette, light and dark, and every scene once.
const AUDITED = ['glow', 'swirl', 'aurora', 'bokeh', 'plain', 'gradient', 'halo'];

describe('ready-made looks', () => {
  it('are ten, with names and ids of their own', () => {
    expect(LOOKS).toHaveLength(10);
    expect(new Set(LOOKS.map((l) => l.id)).size).toBe(10);
    expect(new Set(LOOKS.map((l) => l.name)).size).toBe(10);
  });
  it('use only valid settings, and survive a look code', () => {
    for (const { look } of LOOKS) {
      const s = readSettings({ ...DEFAULTS, ...look });
      for (const [k, v] of Object.entries(look)) expect(s[k as keyof typeof s], k).toEqual(v);
      expect(decodeLook(encodeLook(s))).toEqual(look);
    }
  });
  it('use only backgrounds the readability audit measures', () => {
    for (const { look } of LOOKS) {
      if (look.theme === 'minimal') continue;
      expect(AUDITED.includes(look.bg) || isScene(look.bg), look.bg).toBe(true);
      if (isScene(look.bg)) expect(look.scheme).toBe('dark');
      expect(look.dim).toBeLessThanOrEqual(30);
    }
  });
});
