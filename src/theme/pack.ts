// Turns a design into a real Chrome theme: manifest.json, PNG images and a ZIP, all made in the page.
// Chrome lets no extension recolor its window, so the theme is a file you load once from chrome://extensions.
import { buildPalette, COLOR_KEYS, contrastReport, hexToOklch, mix, oklchToRgb, type Colors, type Design, type RGB } from './palette';

interface Image { width: number; height: number; rgb: Uint8Array }
export interface ThemeFile { path: string; data: Uint8Array }

/* ---------- CRC-32, shared by the PNG and ZIP writers ---------- */
const TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  TABLE[n] = c >>> 0;
}
export function crc32(bytes: Uint8Array, start = 0, end = bytes.length): number {
  let c = 0xffffffff;
  for (let i = start; i < end; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

const join = (parts: Uint8Array[]): Uint8Array => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) out.set(p, (o += p.length) - p.length);
  return out;
};

/* ---------- PNG: opaque 8-bit RGB, zlib from the browser's own CompressionStream ---------- */
async function deflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}
/** Per row, the None, Sub or Up filter that leaves the smallest numbers: flat colors favor Sub, gradients Up. */
function filterRows({ width, height, rgb }: Image): Uint8Array {
  const stride = width * 3;
  const out = new Uint8Array((stride + 1) * height);
  const cand = [0, 1, 2].map(() => new Uint8Array(stride));
  for (let y = 0; y < height; y++) {
    const row = y * stride;
    let best = 0, bestScore = Infinity;
    for (let f = 0; f < 3; f++) {
      let score = 0;
      for (let x = 0; x < stride; x++) {
        const p = f === 1 ? (x >= 3 ? rgb[row + x - 3] : 0) : f === 2 ? (y > 0 ? rgb[row - stride + x] : 0) : 0;
        const r = (rgb[row + x] - p) & 0xff;
        cand[f][x] = r;
        score += r < 128 ? r : 256 - r;
      }
      if (score < bestScore) [bestScore, best] = [score, f];
    }
    out[y * (stride + 1)] = best;
    out.set(cand[best], y * (stride + 1) + 1);
  }
  return out;
}
export async function encodePNG(img: Image): Promise<Uint8Array> {
  const ihdr = new Uint8Array(13);
  const v = new DataView(ihdr.buffer);
  v.setUint32(0, img.width);
  v.setUint32(4, img.height);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // color type: RGB
  return join([new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', await deflate(filterRows(img))), chunk('IEND', new Uint8Array(0))]);
}

/* ---------- ZIP: files stored as they are (PNGs are already compressed) ---------- */
const DOS_DATE = ((2026 - 1980) << 9) | (1 << 5) | 1; // fixed, so the same design always gives the same bytes
export function makeZip(files: ThemeFile[]): Uint8Array {
  const enc = new TextEncoder();
  const locals: Uint8Array[] = [], centrals: Uint8Array[] = [];
  let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.path), crc = crc32(f.data), n = f.data.length;
    const local = new Uint8Array(30 + name.length), lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8 names
    lv.setUint16(12, DOS_DATE, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, n, true);
    lv.setUint32(22, n, true);
    lv.setUint16(26, name.length, true);
    local.set(name, 30);
    const central = new Uint8Array(46 + name.length), cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(14, DOS_DATE, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, n, true);
    cv.setUint32(24, n, true);
    cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true);
    central.set(name, 46);
    locals.push(local, f.data);
    centrals.push(central);
    offset += local.length + n;
  }
  const end = new Uint8Array(22), ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centrals.reduce((s, c) => s + c.length, 0), true);
  ev.setUint32(16, offset, true);
  return join([...locals, ...centrals, end]);
}

/* ---------- Images ---------- */
const blank = (width: number, height: number): Image => ({ width, height, rgb: new Uint8Array(width * height * 3) });
const smooth = (t: number) => t * t * (3 - 2 * t);
/** Frame: a soft glow on the left that fades into the frame color by 70% of the width. */
function frameGradient(base: RGB, glow: RGB, width = 2560, height = 200): Image {
  const img = blank(width, height);
  const row = new Uint8Array(width * 3);
  for (let x = 0; x < width; x++) row.set(mix(glow, base, smooth(Math.min(1, x / (width * 0.7)))), x * 3);
  for (let y = 0; y < height; y++) img.rgb.set(row, y * width * 3);
  return img;
}
/** Frame: a fine grain tile that Chrome repeats. The noise is seeded, so every build gives the same bytes. */
function grainTile(base: RGB, strength: number, seed: number, size = 128): Image {
  const img = blank(size, size);
  let s = seed;
  for (let i = 0; i < size * size; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    const d = Math.round(((s >>> 0) / 4294967296 - 0.5) * 2 * strength);
    for (let j = 0; j < 3; j++) img.rgb[i * 3 + j] = Math.min(255, Math.max(0, base[j] + d));
  }
  return img;
}
/** The extension icon: the frame color with a seed-colored disc, drawn at 4x and scaled down. */
function themeIcon(bg: RGB, accent: RGB, ring: RGB, size = 128): Image {
  const img = blank(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const acc = [0, 0, 0];
      for (let sy = 0; sy < 4; sy++)
        for (let sx = 0; sx < 4; sx++) {
          const d = Math.hypot((x + (sx + 0.5) / 4) / size - 0.5, (y + (sy + 0.5) / 4) / size - 0.5);
          const c = d < 0.24 ? accent : d < 0.3 ? ring : bg;
          for (let j = 0; j < 3; j++) acc[j] += c[j];
        }
      for (let j = 0; j < 3; j++) img.rgb[(y * size + x) * 3 + j] = Math.round(acc[j] / 16);
    }
  return img;
}

const FRAME_IMAGES = [
  ['theme_frame', 'frame', 'images/frame.png'],
  ['theme_frame_inactive', 'frame_inactive', 'images/frame_inactive.png'],
  ['theme_frame_incognito', 'frame_incognito', 'images/frame_incognito.png'],
  ['theme_frame_incognito_inactive', 'frame_incognito_inactive', 'images/frame_incognito_inactive.png'],
] as const;

export const themeName = (d: Design) => `Nex-Theme ${d.name} ${d.mode === 'dark' ? 'Dark' : 'Light'}`;
export const themeSlug = (d: Design) => `nex-theme-${d.name}-${d.mode}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export function themeManifest(d: Design, c: Colors) {
  const colors: Record<string, number[]> = {};
  // button_background is written fully transparent so the window buttons keep the frame look.
  for (const key of COLOR_KEYS) colors[key] = key === 'button_background' ? [...c[key], 0] : [...c[key]];
  const theme: Record<string, unknown> = {};
  if (d.frame !== 'flat') theme.images = Object.fromEntries(FRAME_IMAGES.map(([key, , path]) => [key, path]));
  theme.colors = colors;
  theme.properties = { ntp_logo_alternate: d.mode === 'dark' ? 1 : 0 };
  return { manifest_version: 3, name: themeName(d), version: '1.0.0', description: `${d.name} in ${d.mode}. Made with Nex Tab.`, icons: { 128: 'images/icon128.png' }, theme };
}

/** The whole theme: its colors, the files inside it, the ZIP, and the lowest text contrast. */
export async function buildTheme(d: Design) {
  const colors = buildPalette(d);
  const manifest = themeManifest(d, colors);
  const seed = hexToOklch(d.seed);
  const dark = d.mode === 'dark';
  const accent = oklchToRgb(dark ? 0.72 : 0.56, Math.min(seed.c, 0.19), seed.h);
  const files: ThemeFile[] = [
    { path: 'manifest.json', data: new TextEncoder().encode(JSON.stringify(manifest, null, 2) + '\n') },
    { path: 'images/icon128.png', data: await encodePNG(themeIcon(colors.frame, accent, colors.toolbar)) },
  ];
  if (d.frame !== 'flat') {
    const glow = oklchToRgb(dark ? 0.42 : 0.74, Math.min(seed.c, 0.19) * 0.9, seed.h + 0.5);
    for (const [i, [, key, path]] of FRAME_IMAGES.entries()) {
      const base = colors[key];
      const incognito = key.includes('incognito');
      const img = d.frame === 'gradient'
        ? frameGradient(base, incognito ? mix(base, [255, 255, 255], dark ? 0.06 : 0.08) : mix(base, glow, 0.6))
        : grainTile(base, dark ? 6 : 7, 7 + i);
      files.push({ path, data: await encodePNG(img) });
    }
  }
  return { colors, manifest, files, zip: makeZip(files), slug: themeSlug(d), lowest: contrastReport(colors)[0] };
}
