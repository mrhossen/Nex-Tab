// What the settings panel needs to know about widgets, without loading the widget code.

/** Shapes on an 86 px grid (70 px cells, 16 px gaps): name, width, height, and the room it takes in small squares. */
export const SIZES = {
  c: ['Circle', 70, 70, 0.25],
  p: ['Pill', 328, 70, 0.5],
  s: ['Small', 156, 156, 1],
  m: ['Medium', 328, 156, 2],
  l: ['Large', 328, 328, 4],
  x: ['Extra large', 672, 328, 8],
} as const;
export type Shape = keyof typeof SIZES;

type Meta = { name: string; z: string; v: [string, string][]; max: number };
export const WTYPES = {
  clock: { name: 'Clock', z: 'cpsml', v: [['digital', 'Digital'], ['analog', 'Analog'], ['flip', 'Flip']], max: 2 },
  cal: { name: 'Calendar', z: 'csmlx', v: [['date', 'Date'], ['month', 'Month'], ['week', 'Week']], max: 1 },
  pad: { name: 'Note', z: 'sml', v: [['plain', 'Plain'], ['lined', 'Lined'], ['mono', 'Mono']], max: 3 },
  note: { name: 'Sticky note', z: 'sml', v: [['plain', 'Plain'], ['tape', 'Taped'], ['fold', 'Folded']], max: 3 },
  todo: { name: 'To-do list', z: 'csml', v: [['list', 'List'], ['ring', 'Ring'], ['count', 'Count']], max: 1 },
  focus: { name: "Today's focus", z: 'psm', v: [['line', 'Line'], ['big', 'Big type']], max: 1 },
  countdown: { name: 'Countdown', z: 'cpsm', v: [['number', 'Number'], ['ring', 'Ring'], ['split', 'Weeks and days']], max: 3 },
  timer: { name: 'Pomodoro timer', z: 'cpsml', v: [['digits', 'Digits'], ['ring', 'Ring'], ['rounds', 'Rounds']], max: 1 },
  habits: { name: 'Habit dots', z: 'csml', v: [['week', 'Week'], ['rings', 'Rings'], ['month', 'Month']], max: 1 },
  lines: { name: 'Your own lines', z: 'psm', v: [['plain', 'Plain'], ['quote', 'Quote']], max: 1 },
  year: { name: 'Year progress', z: 'cpsml', v: [['bar', 'Bar'], ['ring', 'Ring'], ['dots', 'Dots']], max: 1 },
  links: { name: 'Project links', z: 'smlx', v: [['list', 'List'], ['icons', 'Icons']], max: 1 },
  events: { name: 'Birthdays and events', z: 'cpsml', v: [['next', 'Next up'], ['list', 'List']], max: 1 },
  world: { name: 'Multi-city clock', z: 'psmlx', v: [['digital', 'Digital'], ['dials', 'Dials'], ['bars', 'Work hours']], max: 1 },
  weather: { name: 'Weather', z: 'cpsml', v: [['now', 'Now'], ['hourly', 'Hourly'], ['week', 'Week']], max: 1 },
  sky: { name: 'Moon and sun', z: 'cpsm', v: [['moon', 'Moon'], ['sun', 'Sun'], ['both', 'Both']], max: 1 },
  prayer: { name: 'Prayer times', z: 'cpsml', v: [['next', 'Next'], ['list', 'List'], ['day', 'Day']], max: 1 },
  fx: { name: 'Exchange rate', z: 'cpsml', v: [['rate', 'Rate'], ['convert', 'Convert'], ['chart', 'Chart'], ['compare', 'Compare']], max: 1 },
  calc: { name: 'Calculator', z: 'psml', v: [['line', 'Line'], ['keys', 'Keys']], max: 1 },
  water: { name: 'Water and breaks', z: 'csm', v: [['water', 'Water'], ['breaks', 'Breaks']], max: 1 },
  quote: { name: 'Quote or word', z: 'psml', v: [['quote', 'Quote'], ['word', 'Word']], max: 1 },
  read: { name: 'Reading list', z: 'sml', v: [['list', 'List'], ['cards', 'Cards']], max: 1 },
  closed: { name: 'Recently closed tabs', z: 'sml', v: [['list', 'List'], ['tiles', 'Tiles']], max: 1 },
  top: { name: 'Most visited', z: 'psml', v: [['tiles', 'Tiles'], ['list', 'List']], max: 1 },
  timetable: { name: 'Timetable', z: 'psmlx', v: [['next', 'Now and next'], ['today', 'Today'], ['week', 'Week']], max: 1 },
  colors: { name: 'Colors', z: 'psml', v: [['swatches', 'Swatches'], ['list', 'With codes']], max: 2 },
} satisfies Record<string, Meta>;
export type WType = keyof typeof WTYPES;

/** Widgets that need a Chrome permission, asked for when added and given back when removed. */
export const PERMS: Partial<Record<WType, chrome.permissions.Permissions['permissions']>> = { closed: ['sessions', 'tabs'], top: ['topSites'] };

/** Each page holds 8 small squares of widgets, and at most 8 cards. All pages together hold at most 24 cards. */
export const ROOM = 8, MAX_WIDGETS = 8, TOTAL = 24;
/** The shape a new widget starts in. */
export const firstShape = (t: WType): Shape => (t === 'links' ? 'l' : WTYPES[t].z.includes('s') ? 's' : WTYPES[t].z[0]) as Shape;

/** How many of each type are on the page, and the room they take. Kept up to date by the widget code once it loads. */
export const widgetCounts: Partial<Record<WType, number>> & { total: number; used: number } = { total: 0, used: 0 };
