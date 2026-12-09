// The settings schema: types, defaults and the checks every saved, pasted or imported value goes through.
// Unknown or invalid values fall back to their defaults, so a bad value can never break the page.

export const SETTINGS_VERSION = 1;

export const CHOICES = {
  theme: [['minimal', 'Minimal'], ['glass', 'Glass']],
  scheme: [['auto', 'Auto'], ['light', 'Light'], ['dark', 'Dark']],
  strength: [['subtle', 'Subtle'], ['regular', 'Regular'], ['strong', 'Strong']],
  openIn: [['same', 'Same tab'], ['new', 'New tab']],
  bmShape: [['squircle', 'Rounded'], ['circle', 'Circle'], ['square', 'Square'], ['pill', 'Pill']],
  bmSize: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large'], ['xl', 'Huge']],
  bmCols: [['4', '4'], ['5', '5'], ['6', '6']],
  bmFill: [['plain', 'Plain'], ['tint', 'Tinted'], ['solid', 'Solid'], ['outline', 'Outline']],
  bmIcon: [['site', 'Site icon'], ['letter', 'Letter']],
  sets: [['1', 'One'], ['2', 'Two'], ['3', 'Three']],
  pageSize: [['auto', 'Auto'], ['normal', 'Normal'], ['wide', 'Large'], ['xwide', 'Larger']],
  layout: [['col', 'Centered'], ['top', 'Top'], ['left', 'Left'], ['low', 'Low'], ['free', 'Custom']],
  dockPos: [['bottom', 'Bottom'], ['top', 'Top']],
  pgMarks: [['dots', 'Dots'], ['icon', 'Icons'], ['num', 'Numbers'], ['let', 'Letters']],
  pgBack: [['clear', 'None'], ['card', 'Card']],
  pgSide: [['left', 'Left'], ['right', 'Right']],
  pgOpen: [['last', 'Last page'], ['first', 'First page']],
  dockSize: [['s', 'Small'], ['m', 'Medium'], ['l', 'Large']],
  dockShelf: [['card', 'Card'], ['clear', 'None'], ['bar', 'Full bar']],
  dockShape: [['match', 'Match'], ['squircle', 'Rounded'], ['circle', 'Circle'], ['square', 'Square']],
  dockFill: [['match', 'Match'], ['plain', 'Plain'], ['tint', 'Tinted'], ['solid', 'Solid'], ['outline', 'Outline']],
  wpFit: [['fill', 'Fill'], ['fit', 'Fit']],
  wpRotate: [['off', 'Never'], ['day', 'Every day'], ['tab', 'Every tab']],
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

/** Ready-made photos, drawn in code. With no photos of your own, the first one shows. */
export const PRESETS = [['dusk', 'Dusk'], ['sunrise', 'Sunrise sea'], ['alpine', 'Alpine'], ['dunes', 'Dunes'], ['lake', 'Forest lake'], ['aurora', 'Northern night']] as const;
export type Preset = (typeof PRESETS)[number][0];

/** Categories of free photos from Wikimedia Commons, for the photo browser and the Daily photo. */
export const CATS = [['nature', 'Nature'], ['city', 'City'], ['animal', 'Animals'], ['travel', 'Travel'], ['food', 'Food'], ['sport', 'Sports'],
  ['tech', 'Technology'], ['space', 'Space'], ['flower', 'Flowers'], ['arch', 'Architecture'], ['art', 'Art'], ['night', 'Night']] as const;
export type Cat = (typeof CATS)[number][0];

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
  /** The dock: a shelf of up to 12 bookmarks at the bottom or top, with its own list. */
  dock: boolean;
  /** Which edge of the page the dock sits on. */
  dockPos: ChoiceValue<'dockPos'>;
  dockSize: ChoiceValue<'dockSize'>;
  dockShelf: ChoiceValue<'dockShelf'>;
  /** Icon shape and color in the dock. Match follows the bookmark style. */
  dockShape: ChoiceValue<'dockShape'>;
  dockFill: ChoiceValue<'dockFill'>;
  /** Magnify the icon under the pointer, and hide the dock below the edge until the pointer reaches it. */
  dockMag: boolean;
  dockHide: boolean;
  /** The page bar: how pages are marked, its backing, its side, and which page a new tab opens on. */
  pgMarks: ChoiceValue<'pgMarks'>;
  pgBack: ChoiceValue<'pgBack'>;
  pgSide: ChoiceValue<'pgSide'>;
  pgOpen: ChoiceValue<'pgOpen'>;
  /** Hide the page bar until the pointer is near it, and change page by scrolling. */
  pgHide: boolean;
  pgScroll: boolean;
  /** Where the greeting, search bar and bookmarks sit. Custom is the synced item "layout". */
  layout: ChoiceValue<'layout'>;
  /** The greeting and the bookmarks can each sit on a card. */
  cardGreet: boolean;
  cardBm: boolean;
  bg: Bg;
  /** The Glass style chosen before Photo. A computer without photos shows this one. */
  bgPrev: Bg;
  /** Wallpaper: Fill crops to cover the screen, Fit shows the whole photo on its average color. */
  wpFit: ChoiceValue<'wpFit'>;
  /** Wallpaper: keep one photo, or show the next one each day or each new tab. */
  wpRotate: ChoiceValue<'wpRotate'>;
  /** Wallpaper focus point for Fill, in percent across and down (0 to 100). */
  wpX: number;
  wpY: number;
  /** Wallpaper blur in px, 0 to 20 in steps of 2. */
  wpBlur: number;
  /** The chosen photo number, 0 to 11. Photos stay on each computer; only the number syncs. */
  wpPick: number;
  /** The photo number for dark mode, or -1 for none. */
  wpDark: number;
  /** A ready-made photo, or '' for your own photos. */
  wpPre: Preset | '';
  /** Daily photo from Wikimedia Commons: on or off. Off by default, so nothing goes online until it is chosen. */
  potd: boolean;
  /** Which daily photo: '' is Wikimedia's picture of the day, or a category for one of its photos each day. */
  daily: Cat | '';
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
  /** Your own links that match what you type, listed under the search bar. */
  suggest: boolean;
  /** A welcome line above the search bar, such as Good morning, Rahat. */
  greet: boolean;
  /** The name in the welcome line. Empty leaves it out. */
  name: string;
  /** The page on screen: the number of its bookmark list, 0 to 5. Kept on this computer, not synced. */
  set: number;
}

export const DEFAULTS: Readonly<Settings> = Object.freeze({
  v: SETTINGS_VERSION,
  theme: 'minimal', scheme: 'auto', strength: 'regular', openIn: 'same',
  bmShape: 'squircle', bmSize: 'm', bmCols: '6', bmFill: 'plain', bmIcon: 'site', sets: '1', greetFont: 'system', pageSize: 'auto',
  dock: false, dockPos: 'bottom', dockSize: 'm', dockShelf: 'card', dockShape: 'match', dockFill: 'match', dockMag: true, dockHide: false,
  pgMarks: 'dots', pgBack: 'clear', pgSide: 'left', pgOpen: 'last', pgHide: false, pgScroll: true,
  layout: 'col', cardGreet: false, cardBm: false,
  bg: 'glow', bgPrev: 'glow', wpFit: 'fill', wpRotate: 'off', wpX: 50, wpY: 50, wpBlur: 0, wpPick: 0, wpDark: -1, wpPre: '', potd: false, daily: '', wall: '1', dim: 15, greetSize: 100,
  search: true, bookmarks: true, bmLabels: true, tod: false, photoTint: true, numKeys: true, zen: false, focusBar: false, suggest: true, greet: true, name: '',
  set: 0,
});

export const BOOLS = ['search', 'bookmarks', 'bmLabels', 'tod', 'photoTint', 'numKeys', 'zen', 'focusBar', 'suggest', 'greet', 'potd', 'dock', 'dockMag', 'dockHide', 'cardGreet', 'cardBm', 'pgHide', 'pgScroll'] as const;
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
  if (typeof src.wall === 'string' || typeof src.wall === 'number') {
    if (/^([1-9]|1[0-2])$/.test(String(src.wall))) out.wall = String(src.wall);
  }
  if (BGS.some(([v]) => v === src.bg)) out.bg = src.bg as Bg;
  if (PRESETS.some(([v]) => v === src.wpPre)) out.wpPre = src.wpPre as Preset;
  if (CATS.some(([v]) => v === src.daily)) out.daily = src.daily as Cat;
  if (BGS.some(([v]) => v === src.bgPrev && v !== 'photo')) out.bgPrev = src.bgPrev as Bg;
  const num = (k: 'wpX' | 'wpY' | 'wpBlur' | 'wpPick' | 'wpDark', lo: number, hi: number, step = 1) => {
    const v = src[k];
    if (typeof v === 'number' && Number.isFinite(v)) out[k] = Math.min(hi, Math.max(lo, Math.round(v / step) * step));
  };
  num('wpX', 0, 100);
  num('wpY', 0, 100);
  num('wpBlur', 0, 20, 2);
  num('wpPick', 0, 11);
  num('wpDark', -1, 11);
  if (typeof src.greetSize === 'number' && Number.isFinite(src.greetSize)) out.greetSize = Math.min(200, Math.max(60, Math.round(src.greetSize / 5) * 5));
  if (typeof src.dim === 'number' && Number.isFinite(src.dim)) out.dim = Math.min(60, Math.max(0, Math.round(src.dim)));
  for (const k of BOOLS) if (typeof src[k] === 'boolean') out[k] = src[k] as boolean;
  if (typeof src.name === 'string') out.name = src.name.replace(/\s+/g, ' ').trim().slice(0, 24);
  if (Number.isInteger(src.set) && (src.set as number) > 0 && (src.set as number) < 6) out.set = src.set as number;
  return out;
}

/** The welcome line for an hour of the day: morning 5 to 12, afternoon 12 to 17, evening to midnight, night to 5. */
export function greeting(hour: number, name: string): string {
  const part = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name}` : part;
}
