// Nex-Theme's palette engine: one design in, all 24 Chrome theme colors out.
// OKLCH keeps lightness steps even across hues, so one seed color gives predictable light and dark palettes,
// and every text color is pushed until it meets a WCAG contrast target.
export type RGB = [number, number, number];

/** Every color key a Chrome theme reads, from Chromium's browser_theme_pack.cc (checked 2 December 2026). */
export const COLOR_KEYS = [
  'background_tab', 'background_tab_inactive', 'background_tab_incognito', 'background_tab_incognito_inactive',
  'bookmark_text', 'button_background', 'frame', 'frame_inactive', 'frame_incognito', 'frame_incognito_inactive',
  'ntp_background', 'ntp_header', 'ntp_link', 'ntp_text', 'omnibox_background', 'omnibox_text',
  'tab_background_text', 'tab_background_text_inactive', 'tab_background_text_incognito', 'tab_background_text_incognito_inactive',
  'tab_text', 'toolbar', 'toolbar_button_icon', 'toolbar_text',
] as const;
export type ColorKey = (typeof COLOR_KEYS)[number];
export type Colors = Record<ColorKey, RGB>;

/** Text and icon colors, each with the background it sits on. */
export const CONTRAST_PAIRS: [ColorKey, ColorKey][] = [
  ['tab_text', 'toolbar'], ['toolbar_text', 'toolbar'], ['bookmark_text', 'toolbar'], ['toolbar_button_icon', 'toolbar'],
  ['omnibox_text', 'omnibox_background'], ['ntp_text', 'ntp_background'], ['ntp_link', 'ntp_background'],
  ['tab_background_text', 'background_tab'], ['tab_background_text_inactive', 'background_tab_inactive'],
  ['tab_background_text_incognito', 'background_tab_incognito'], ['tab_background_text_incognito_inactive', 'background_tab_incognito_inactive'],
];

/** Minimum contrast for text and for icons at each contrast level. */
export const CONTRAST_TARGETS = { soft: { text: 4.5, icon: 3 }, standard: { text: 7, icon: 4.5 }, high: { text: 10, icon: 7 } };
export const MODES = ['light', 'dark'] as const;
export const LEVELS = ['soft', 'standard', 'high'] as const;
export const TOOLBARS = ['tinted', 'neutral'] as const;
export const FRAMES = ['flat', 'gradient', 'grain'] as const;

export interface Design {
  name: string;
  seed: string;
  mode: (typeof MODES)[number];
  contrast: (typeof LEVELS)[number];
  toolbar: (typeof TOOLBARS)[number];
  frame: (typeof FRAMES)[number];
  overrides: Partial<Record<ColorKey, string>>;
}
export const DEFAULT_DESIGN: Design = { name: 'Ocean', seed: '#1f6feb', mode: 'light', contrast: 'standard', toolbar: 'tinted', frame: 'flat', overrides: {} };

const HEX = /^#[0-9a-f]{6}$/i;
export const hexToRgb = (hex: string): RGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as RGB;
export const rgbToHex = (c: RGB): string => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const pick = <T extends string>(v: unknown, list: readonly T[], fallback: T): T => (list.includes(v as T) ? (v as T) : fallback);

/** Any stored or pasted value becomes a valid design: unknown fields are dropped, bad values fall back. */
export function normalizeDesign(input: unknown): Design {
  const d = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>;
  const overrides: Design['overrides'] = {};
  if (d.overrides && typeof d.overrides === 'object') {
    for (const [k, v] of Object.entries(d.overrides)) if ((COLOR_KEYS as readonly string[]).includes(k) && typeof v === 'string' && HEX.test(v)) overrides[k as ColorKey] = v.toLowerCase();
  }
  return {
    name: typeof d.name === 'string' && d.name.trim() ? d.name.trim().slice(0, 30) : DEFAULT_DESIGN.name,
    seed: typeof d.seed === 'string' && HEX.test(d.seed) ? d.seed.toLowerCase() : DEFAULT_DESIGN.seed,
    mode: pick(d.mode, MODES, 'light'),
    contrast: pick(d.contrast, LEVELS, 'standard'),
    toolbar: pick(d.toolbar, TOOLBARS, 'tinted'),
    frame: pick(d.frame, FRAMES, 'flat'),
    overrides,
  };
}

/* ---------- Color math ---------- */
const toLinear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4));
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);

export function hexToOklch(hex: string): { l: number; c: number; h: number } {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, c: Math.hypot(A, B), h: Math.atan2(B, A) };
}

function oklchToLinear(L: number, C: number, H: number): number[] {
  const A = C * Math.cos(H), B = C * Math.sin(H);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** OKLCH to sRGB. Chroma is reduced until the color fits sRGB. */
export function oklchToRgb(L: number, C: number, H: number): RGB {
  let c = C;
  let lin = oklchToLinear(L, c, H);
  for (let i = 0; i < 60 && lin.some((v) => v < -0.0001 || v > 1.0001); i++) lin = oklchToLinear(L, (c *= 0.93), H);
  return lin.map((v) => Math.round(Math.min(1, Math.max(0, toGamma(Math.min(1, Math.max(0, v))))) * 255)) as RGB;
}

const luminance = (c: RGB) => {
  const [r, g, b] = c.map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export function contrast(a: RGB, b: RGB): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => Math.round(v + (b[i] - v) * t)) as RGB;

/** Moves a text color's lightness away from its background until it reaches the target contrast. */
function fitText(bg: RGB, startL: number, chroma: number, hue: number, target: number): RGB {
  const light = contrast(bg, [0, 0, 0]) > contrast(bg, [255, 255, 255]);
  let L = startL;
  let rgb = oklchToRgb(L, chroma, hue);
  while (contrast(rgb, bg) < target && L > 0 && L < 1) {
    L = Math.min(1, Math.max(0, L + (light ? -0.01 : 0.01)));
    rgb = oklchToRgb(L, chroma * (light ? 1 : 0.9), hue);
  }
  return rgb;
}

/** All 24 colors for a design. Hand-set colors win over generated ones. */
export function buildPalette(design: Design): Colors {
  const d = design;
  const seed = hexToOklch(d.seed);
  const k = Math.min(seed.c, 0.19), h = seed.h;
  const dark = d.mode === 'dark', high = d.contrast === 'high';
  const tb = d.toolbar === 'neutral' ? 0.25 : 1;
  const tone = (L: number, f: number) => oklchToRgb(Math.min(1, Math.max(0, L)), k * f, h);
  const grey = (L: number) => oklchToRgb(L, 0.012, h);
  // High contrast pushes the surfaces toward white or black.
  const lift = high ? (dark ? -0.06 : 0.02) : 0;
  const s = dark
    ? { frame: tone(0.24 + lift, 0.45), frame_inactive: tone(0.27 + lift, 0.22), frame_incognito: grey(0.2 + lift), frame_incognito_inactive: grey(0.24 + lift),
        toolbar: tone(0.31 + lift, 0.32 * tb), omnibox_background: tone(0.22 + lift, 0.28 * tb), ntp_background: tone(0.19 + lift, 0.25), ntp_header: tone(0.32 + lift, 0.35) }
    : { frame: tone(0.86 + lift, 0.42), frame_inactive: tone(0.91 + lift, 0.2), frame_incognito: grey(0.3), frame_incognito_inactive: grey(0.36),
        toolbar: tone(0.975 + lift, 0.1 * tb), omnibox_background: tone(0.93 + lift, 0.16 * tb), ntp_background: tone(0.975 + lift, 0.07), ntp_header: tone(0.9 + lift, 0.3) };
  const t = CONTRAST_TARGETS[d.contrast];
  const text = (bg: RGB, target = t.text) => fitText(bg, dark ? 0.93 : 0.24, k * (dark ? 0.05 : 0.2), h, target);
  const c: Colors = {
    ...s,
    background_tab: s.frame, background_tab_inactive: s.frame_inactive, background_tab_incognito: s.frame_incognito, background_tab_incognito_inactive: s.frame_incognito_inactive,
    button_background: s.toolbar, // written with alpha 0, so the window buttons stay transparent
    tab_text: text(s.toolbar), toolbar_text: text(s.toolbar), bookmark_text: text(s.toolbar),
    toolbar_button_icon: fitText(s.toolbar, dark ? 0.8 : 0.36, k * 0.3, h, t.icon),
    omnibox_text: text(s.omnibox_background),
    ntp_text: text(s.ntp_background),
    ntp_link: fitText(s.ntp_background, dark ? 0.8 : 0.48, k * (dark ? 0.85 : 1), h, Math.min(t.text, 7)),
    tab_background_text: text(s.frame, Math.max(4.5, t.text - 2)),
    tab_background_text_inactive: text(s.frame_inactive, 4.5),
    tab_background_text_incognito: fitText(s.frame_incognito, 0.86, 0.01, h, Math.max(4.5, t.text - 2)),
    tab_background_text_incognito_inactive: fitText(s.frame_incognito_inactive, 0.78, 0.01, h, 4.5),
  };
  for (const [key, hex] of Object.entries(d.overrides)) c[key as ColorKey] = hexToRgb(hex);
  return c;
}

/** Contrast of every text pair, lowest first. */
export const contrastReport = (c: Colors) =>
  CONTRAST_PAIRS.map(([fg, bg]) => ({ fg, bg, ratio: contrast(c[fg], c[bg]) })).sort((a, b) => a.ratio - b.ratio);
