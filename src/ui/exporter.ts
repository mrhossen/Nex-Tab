// Theme exporter: turns the look on screen into a Chrome theme, so the window frame, tabs and toolbar match
// the new tab page. Chrome lets no extension recolor the frame live, so this writes a small theme package
// (one manifest.json with colors, under 2 KB) in a zip that you load once from chrome://extensions.
// Loaded only when you press Download.
import { node, stage } from '../app';
import { contrast, rgbOf } from './themes';

type RGB = [number, number, number];

/** The color a CSS value resolves to on the page, as RGB. The canvas reads any color space Chrome supports. */
function resolve(value: string, inside: HTMLElement = stage): RGB {
  const probe = node('span', { hidden: true });
  probe.style.color = value;
  inside.append(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  return rgbOf(c);
}
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;
const css = (c: RGB) => `rgb(${c.join(' ')})`;
const hex = (c: RGB) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
const WHITE: RGB = [255, 255, 255], BLACK: RGB = [0, 0, 0];
/** Keeps text readable: falls back to black or white when the color is too close to its background. */
const readable = (fg: RGB, bg: RGB, min = 4.5): RGB => (contrast(css(fg), css(bg)) >= min ? fg : contrast(css(WHITE), css(bg)) > contrast(css(BLACK), css(bg)) ? WHITE : BLACK);

/** The page's main colors: the background people see most, the text on it, and the accent. */
export function pageColors(): { bg: RGB; fg: RGB; accent: RGB; dark: boolean } {
  // Glass: the wallpaper's base color (its last background layer), or the photo's average color.
  const wall = stage.dataset.theme === 'glass' ? stage.querySelector<HTMLElement>('#wall') : null;
  const photo = stage.style.getPropertyValue('--photo-avg');
  const base = wall && getComputedStyle(wall).backgroundColor;
  const bg = photo && wall ? resolve(photo) : base && !/rgba\(0, 0, 0, 0\)|transparent/.test(base) ? rgbOf(base) : resolve('var(--bg)');
  const fg = resolve('var(--ink)');
  const accent = resolve('var(--accent)');
  const dark = contrast(css(bg), '#000') < contrast(css(bg), '#fff');
  return { bg, fg, accent, dark };
}

/** Chrome theme colors from the page's colors. Key names follow Chromium's browser_theme_pack.cc. */
export function themeColors(): Record<string, RGB> {
  const { bg, fg, accent, dark } = pageColors();
  const frame = mix(bg, dark ? WHITE : BLACK, dark ? 0.04 : 0.06);
  const toolbar = mix(bg, WHITE, dark ? 0.1 : 0.7);
  const omnibox = dark ? mix(bg, BLACK, 0.3) : mix(bg, BLACK, 0.05);
  const incognito = mix(frame, BLACK, dark ? 0.4 : 0.75);
  const text = readable(fg, toolbar);
  const muted = readable(mix(fg, frame, 0.3), frame, 3);
  return {
    frame, frame_inactive: mix(frame, toolbar, 0.35), frame_incognito: incognito, frame_incognito_inactive: mix(incognito, WHITE, 0.08),
    background_tab: frame, background_tab_inactive: mix(frame, toolbar, 0.35), background_tab_incognito: incognito, background_tab_incognito_inactive: incognito,
    background_tab_text: muted, background_tab_text_inactive: muted, background_tab_text_incognito: readable(muted, incognito, 3), background_tab_text_incognito_inactive: readable(muted, incognito, 3),
    toolbar, tab_text: text, toolbar_text: text, toolbar_button_icon: readable(mix(fg, toolbar, 0.15), toolbar, 3), bookmark_text: text,
    omnibox_background: omnibox, omnibox_text: readable(fg, omnibox),
    ntp_background: bg, ntp_text: readable(fg, bg), ntp_link: readable(accent, bg, 3), ntp_header: frame, button_background: frame,
  };
}

export const mainColor = (): string => hex(pageColors().bg);

export function themeManifest(name: string): string {
  return JSON.stringify(
    { manifest_version: 3, name: `${name} (Nex Tab)`.slice(0, 45), version: '1.0', description: 'Window colors made by Nex Tab to match your new tab page.', theme: { colors: themeColors() } },
    null,
    2,
  );
}

/* ---------- A minimal ZIP writer: stored files, no compression, which is plenty for one small text file ---------- */
const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (b: Uint8Array) => {
  let c = 0xffffffff;
  for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
export function zip(files: [string, string][]): Blob {
  const enc = new TextEncoder(), parts: Uint8Array[] = [], central: Uint8Array[] = [];
  let offset = 0;
  const header = (size: number, fill: (v: DataView) => void) => {
    const b = new Uint8Array(size);
    fill(new DataView(b.buffer));
    return b;
  };
  for (const [path, text] of files) {
    const name = enc.encode(path), data = enc.encode(text), crc = crc32(data);
    const common = (v: DataView, at: number) => {
      v.setUint16(at, 20, true); // version needed
      v.setUint16(at + 2, 0x0800, true); // UTF-8 names
      v.setUint16(at + 4, 0, true); // stored
      v.setUint32(at + 6, 0x00210000, true); // 1980-01-01 00:00
      v.setUint32(at + 10, crc, true);
      v.setUint32(at + 14, data.length, true);
      v.setUint32(at + 18, data.length, true);
      v.setUint16(at + 22, name.length, true);
    };
    const local = header(30, (v) => {
      v.setUint32(0, 0x04034b50, true);
      common(v, 4);
    });
    central.push(header(46, (v) => {
      v.setUint32(0, 0x02014b50, true);
      v.setUint16(4, 20, true);
      common(v, 6);
      v.setUint32(42, offset, true);
    }), name);
    parts.push(local, name, data);
    offset += local.length + name.length + data.length;
  }
  const size = central.reduce((s, b) => s + b.length, 0);
  const end = header(22, (v) => {
    v.setUint32(0, 0x06054b50, true);
    v.setUint16(8, files.length, true);
    v.setUint16(10, files.length, true);
    v.setUint32(12, size, true);
    v.setUint32(16, offset, true);
  });
  return new Blob([...parts, ...central, end] as BlobPart[], { type: 'application/zip' });
}

/** Downloads the theme as nex-tab-theme.zip, with one folder inside to load in chrome://extensions. */
export function downloadTheme(name = 'My look'): string {
  const folder = 'nex-tab-theme';
  const url = URL.createObjectURL(zip([[`${folder}/manifest.json`, themeManifest(name)]]));
  const a = node('a', { href: url, download: `${folder}.zip` });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return `${folder}.zip`;
}
