// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { inflateSync } from 'node:zlib';
import { buildPalette, COLOR_KEYS, contrast, CONTRAST_TARGETS, FRAMES, LEVELS, MODES, normalizeDesign, rgbToHex, TOOLBARS } from '../../src/theme/palette';
import { buildTheme, crc32 } from '../../src/theme/pack';
import { PRESETS } from '../../src/theme/presets';

/** Reads a stored ZIP, checking every entry's CRC. */
function readZip(zip: Uint8Array): Record<string, Uint8Array> {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const eocd = zip.length - 22;
  expect(v.getUint32(eocd, true)).toBe(0x06054b50);
  const out: Record<string, Uint8Array> = {};
  let p = v.getUint32(eocd + 16, true);
  for (let i = 0; i < v.getUint16(eocd + 10, true); i++) {
    expect(v.getUint32(p, true)).toBe(0x02014b50);
    const size = v.getUint32(p + 24, true), nameLen = v.getUint16(p + 28, true), local = v.getUint32(p + 42, true);
    const name = new TextDecoder().decode(zip.subarray(p + 46, p + 46 + nameLen));
    expect(v.getUint32(local, true)).toBe(0x04034b50);
    const start = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    const data = zip.subarray(start, start + size);
    expect(crc32(data)).toBe(v.getUint32(p + 16, true));
    out[name] = data;
    p += 46 + nameLen + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
  }
  return out;
}

/** Decodes a PNG far enough to prove it is complete: chunk CRCs, then the pixel data's size. */
function checkPng(bytes: Uint8Array): { width: number; height: number } {
  expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8, width = 0, height = 0;
  const idat: Uint8Array[] = [];
  while (p < bytes.length) {
    const len = v.getUint32(p), type = new TextDecoder().decode(bytes.subarray(p + 4, p + 8));
    expect(crc32(bytes, p + 4, p + 8 + len)).toBe(v.getUint32(p + 8 + len));
    if (type === 'IHDR') [width, height] = [v.getUint32(p + 8), v.getUint32(p + 12)];
    if (type === 'IDAT') idat.push(bytes.subarray(p + 8, p + 8 + len));
    p += 12 + len;
  }
  expect(inflateSync(Buffer.concat(idat)).length).toBe(height * (1 + width * 3));
  return { width, height };
}

describe('normalizeDesign', () => {
  it('turns anything into a valid design', () => {
    expect(normalizeDesign(null).seed).toBe('#1f6feb');
    const d = normalizeDesign({ seed: '#ABCDEF', mode: 'purple', frame: 'grain', extra: 1, overrides: { frame: '#ff0000', nope: '#000000', toolbar: 'red' } });
    expect(d).toMatchObject({ seed: '#abcdef', mode: 'light', frame: 'grain', overrides: { frame: '#ff0000' } });
    expect('extra' in d).toBe(false);
    expect(normalizeDesign({ name: 'x'.repeat(99) }).name).toHaveLength(30);
  });
});

describe('palette', () => {
  it('meets the contrast targets for every option and very different colors', () => {
    for (const seed of ['#1f6feb', '#e2603a', '#2fb59a', '#ffd400', '#6b7280', '#000000', '#ffffff'])
      for (const mode of MODES)
        for (const level of LEVELS)
          for (const toolbar of TOOLBARS) {
            const c = buildPalette(normalizeDesign({ seed, mode, contrast: level, toolbar }));
            const t = CONTRAST_TARGETS[level];
            expect(contrast(c.toolbar_text, c.toolbar)).toBeGreaterThanOrEqual(t.text - 0.01);
            expect(contrast(c.omnibox_text, c.omnibox_background)).toBeGreaterThanOrEqual(t.text - 0.01);
            expect(contrast(c.toolbar_button_icon, c.toolbar)).toBeGreaterThanOrEqual(t.icon - 0.01);
            expect(contrast(c.tab_background_text, c.background_tab)).toBeGreaterThanOrEqual(4.5);
            expect(contrast(c.tab_background_text_incognito, c.background_tab_incognito)).toBeGreaterThanOrEqual(4.5);
          }
  });
  it('lets hand-set colors win', () => {
    expect(rgbToHex(buildPalette(normalizeDesign({ overrides: { frame: '#ff0000' } })).frame)).toBe('#ff0000');
  });
});

describe('buildTheme', () => {
  it('makes a valid, small Chrome theme for every preset, version and frame', async () => {
    for (const preset of PRESETS)
      for (const mode of MODES) {
        const t = await buildTheme(normalizeDesign({ ...preset, mode }));
        const files = readZip(t.zip);
        expect(Object.keys(files).sort()).toEqual(t.files.map((f) => f.path).sort());
        const m = JSON.parse(new TextDecoder().decode(files['manifest.json']));
        expect(m.manifest_version).toBe(3);
        expect(Object.keys(m.theme.colors).sort()).toEqual([...COLOR_KEYS].sort());
        expect(m.theme.colors.button_background[3]).toBe(0);
        for (const path of Object.values<string>(m.theme.images ?? {})) expect(files[path]).toBeDefined();
        for (const [path, data] of Object.entries(files)) if (path.endsWith('.png')) checkPng(data);
        expect(checkPng(files['images/icon128.png'])).toEqual({ width: 128, height: 128 });
        expect(t.zip.length).toBeLessThan(preset.frame === 'flat' ? 6 * 1024 : 80 * 1024);
        expect(t.lowest.ratio).toBeGreaterThanOrEqual(4.5);
        expect(t.slug).toMatch(/^nex-theme-[a-z0-9-]+-(light|dark)$/);
      }
  });
  it('gives the same bytes for the same design', async () => {
    const d = normalizeDesign({ ...PRESETS[1], mode: 'dark' });
    expect((await buildTheme(d)).zip).toEqual((await buildTheme(d)).zip);
  });
  it('writes frame images only for the gradient and texture frames', async () => {
    for (const frame of FRAMES) {
      const t = await buildTheme(normalizeDesign({ frame }));
      expect(t.files.length).toBe(frame === 'flat' ? 2 : 6);
    }
  });
});
