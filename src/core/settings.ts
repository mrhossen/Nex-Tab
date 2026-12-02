// The settings schema: types, defaults and the checks every saved, pasted or imported value goes through.
// Unknown or invalid values fall back to their defaults, so a bad value can never break the page.

export const SETTINGS_VERSION = 1;

export const CHOICES = {
  theme: [['minimal', 'Minimal'], ['glass', 'Glass']],
  scheme: [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']],
  tone: [['normal', 'Normal'], ['black', 'Black'], ['contrast', 'Contrast']],
  strength: [['subtle', 'Subtle'], ['regular', 'Regular'], ['strong', 'Strong']],
  openIn: [['same', 'Same tab'], ['new', 'New tab']],
  bmShape: [['squircle', 'Rounded'], ['circle', 'Circle'], ['square', 'Square'], ['pill', 'Pill']],
  bmSize: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Huge']],
  bmCols: [['4', '4'], ['5', '5'], ['6', '6']],
  bmFill: [['plain', 'Plain'], ['tint', 'Tinted'], ['solid', 'Solid'], ['outline', 'Outline']],
  bmIcon: [['site', 'Site icon'], ['letter', 'Letter']],
  sets: [['1', 'One'], ['2', 'Two'], ['3', 'Three']],
  pageSize: [['auto', 'Auto'], ['normal', 'Normal'], ['wide', 'Large'], ['xwide', 'Larger']],
  greetFont: [['system', 'Default'], ['poppins', 'Poppins'], ['sora', 'Sora'], ['grotesk', 'Grotesk'], ['montserrat', 'Montserrat'], ['comfortaa', 'Comfortaa'], ['quicksand', 'Quicksand'], ['bebas', 'Bebas Neue'], ['righteous', 'Righteous'], ['fraunces', 'Fraunces'], ['dancing', 'Dancing'], ['vibes', 'Vibes'], ['serif', 'Serif'], ['mono', 'Mono']],
} as const;

type ChoiceKey = keyof typeof CHOICES;
type ChoiceValue<K extends ChoiceKey> = (typeof CHOICES)[K][number][0];

/** Background styles for Glass. All are CSS only, except Photo. */
export const BGS = [['glow', 'Glow'], ['swirl', 'Swirl'], ['aurora', 'Aurora'], ['bokeh', 'Bokeh'],
  ['plain', 'Plain'], ['gradient', 'Gradient'], ['halo', 'Halo'], ['photo', 'Photo'],
  // Scenes: dark pictures drawn in CSS. Added after Photo so older look codes keep their meaning.
  ['polar', 'Polar lights'], ['ocean', 'Ocean'], ['charcoal', 'Charcoal'], ['borealis', 'Borealis'], ['corners', 'Corner glow'],
  ['goldbokeh', 'Gold bokeh'], ['grid', 'Dev grid'], ['network', 'Network'], ['code', 'Code'], ['binary', 'Binary'],
  ['milkyway', 'Milky Way'], ['galaxy', 'Galaxy'], ['nebula', 'Nebula'], ['stars', 'Stars'],
  ['nebworld', 'Nebula world'], ['saturn', 'Saturn'], ['horizon', 'Horizon'], ['redplanet', 'Red planet'], ['alien', 'Alien system'], ['dream', 'Dream']] as const;
export type Bg = (typeof BGS)[number][0];
/** The first scene in BGS. Scenes are always dark, so the page text turns light on them. */
const FIRST_SCENE = BGS.findIndex(([v]) => v === 'polar');
export const isScene = (bg: string): boolean => BGS.findIndex(([v]) => v === bg) >= FIRST_SCENE;

/** The six color palettes, numbered 1 to 6 in the CSS. */
export const WALLS = ['Aurora', 'Lagoon', 'Peach', 'Orchid', 'Meadow', 'Slate', 'Sand', 'Sage', 'Rose', 'Mist', 'Lilac', 'Graphite'] as const;

/** Time of day: each part of the day uses one of the six palettes. */
export const PERIODS = {
  morning: ['Morning', '3'], day: ['Day', '2'], evening: ['Evening', '4'], night: ['Night', '6'],
} as const;
export type Period = keyof typeof PERIODS;
export const periodOf = (hour: number): Period =>
  hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 17 ? 'day' : hour >= 17 && hour < 21 ? 'evening' : 'night';

export interface Settings {
  v: number;
  theme: ChoiceValue<'theme'>;
  scheme: ChoiceValue<'scheme'>;
  /** True black forces dark with pure black; high contrast makes text and edges stronger. */
  tone: ChoiceValue<'tone'>;
  /** Your own color, #rrggbb, or empty for the built-in blue. Buttons and links follow it in light and dark. */
  seed: string;
  /** A separate background and palette for dark mode. */
  split: boolean;
  bgD: Bg;
  wallD: string;
  strength: ChoiceValue<'strength'>;
  openIn: ChoiceValue<'openIn'>;
  bmShape: ChoiceValue<'bmShape'>;
  bmSize: ChoiceValue<'bmSize'>;
  /** Bookmarks per row in the grid shapes. Pill wraps on its own. */
  bmCols: ChoiceValue<'bmCols'>;
  bmFill: ChoiceValue<'bmFill'>;
  bmIcon: ChoiceValue<'bmIcon'>;
  sets: ChoiceValue<'sets'>;
  /** Typeface of the welcome message. Serif and Mono use fonts on the computer; the others ship with the extension and load only when picked. */
  greetFont: ChoiceValue<'greetFont'>;
  /** Size of the middle of the page: the welcome message, search bar and bookmarks. Auto grows it on big screens. */
  pageSize: ChoiceValue<'pageSize'>;
  bg: Bg;
  wall: string;
  dim: number;
  /** Size of the welcome message, in percent of the normal size (60 to 200). */
  greetSize: number;
  search: boolean;
  bookmarks: boolean;
  bmLabels: boolean;
  tod: boolean;
  photoTint: boolean;
  numKeys: boolean;
  zen: boolean;
  focusBar: boolean;
  /** A welcome line above the search bar, such as Good morning, Rahat. */
  greet: boolean;
  /** The name in the welcome line. Empty leaves it out. */
  name: string;
  /** The bookmark set on screen, 0 to 2. */
  set: number;
}

export const DEFAULTS: Readonly<Settings> = Object.freeze({
  v: SETTINGS_VERSION,
  theme: 'minimal', scheme: 'auto', tone: 'normal', seed: '', split: false, bgD: 'aurora', wallD: '6', strength: 'regular', openIn: 'same',
  bmShape: 'squircle', bmSize: 'm', bmCols: '6', bmFill: 'plain', bmIcon: 'site', sets: '1', greetFont: 'system', pageSize: 'auto',
  bg: 'glow', wall: '1', dim: 15, greetSize: 100,
  search: true, bookmarks: true, bmLabels: true, tod: false, photoTint: true, numKeys: true, zen: false, focusBar: false, greet: true, name: '',
  set: 0,
});

export const BOOLS = ['split', 'search', 'bookmarks', 'bmLabels', 'tod', 'photoTint', 'numKeys', 'zen', 'focusBar', 'greet'] as const;
export type BoolKey = (typeof BOOLS)[number];

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Upgrades older saved shapes to the current one. Version 1 is the first, so there is nothing to move yet. */
export function migrate(saved: Record<string, unknown>): Record<string, unknown> {
  return saved;
}

/** Returns a complete, valid settings object from anything. */
export function readSettings(saved: unknown): Settings {
  const out: Settings = { ...DEFAULTS };
  if (!isObj(saved)) return out;
  const src = migrate(saved);
  const o = out as unknown as Record<string, unknown>;
  for (const k of Object.keys(CHOICES) as ChoiceKey[]) {
    if (CHOICES[k].some(([v]) => v === src[k])) o[k] = src[k];
  }
  const isWall = (v: unknown) => (typeof v === 'string' || typeof v === 'number') && /^([1-9]|1[0-2])$/.test(String(v));
  if (isWall(src.wall)) out.wall = String(src.wall);
  if (isWall(src.wallD)) out.wallD = String(src.wallD);
  if (BGS.some(([v]) => v === src.bg)) out.bg = src.bg as Bg;
  if (BGS.some(([v]) => v === src.bgD)) out.bgD = src.bgD as Bg;
  if (typeof src.seed === 'string' && /^#[0-9a-f]{6}$/i.test(src.seed)) out.seed = src.seed.toLowerCase();
  if (typeof src.greetSize === 'number' && Number.isFinite(src.greetSize)) out.greetSize = Math.min(200, Math.max(60, Math.round(src.greetSize / 5) * 5));
  if (typeof src.dim === 'number' && Number.isFinite(src.dim)) out.dim = Math.min(60, Math.max(0, Math.round(src.dim)));
  for (const k of BOOLS) if (typeof src[k] === 'boolean') out[k] = src[k] as boolean;
  if (typeof src.name === 'string') out.name = src.name.replace(/\s+/g, ' ').trim().slice(0, 24);
  if (src.set === 1 || src.set === 2) out.set = src.set;
  if (out.set >= Number(out.sets)) out.set = 0;
  return out;
}

/** The welcome line for an hour of the day: morning 5 to 12, afternoon 12 to 17, evening after that. */
export function greeting(hour: number, name: string): string {
  const part = hour >= 5 && hour < 12 ? 'Good morning' : hour >= 12 && hour < 17 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name}` : part;
}
