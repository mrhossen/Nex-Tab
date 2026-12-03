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
  timer: { name: 'Focus timer', z: 'csm', v: [['digits', 'Digits'], ['ring', 'Ring']], max: 1 },
  habits: { name: 'Habit dots', z: 'csml', v: [['week', 'Week'], ['rings', 'Rings'], ['month', 'Month']], max: 1 },
  lines: { name: 'Your own lines', z: 'psm', v: [['plain', 'Plain'], ['quote', 'Quote']], max: 1 },
  year: { name: 'Year progress', z: 'cpsml', v: [['bar', 'Bar'], ['ring', 'Ring'], ['dots', 'Dots']], max: 1 },
  links: { name: 'Project links', z: 'smlx', v: [['list', 'List'], ['icons', 'Icons']], max: 1 },
  events: { name: 'Birthdays and events', z: 'cpsml', v: [['next', 'Next up'], ['list', 'List']], max: 1 },
  world: { name: 'Multi-city clock', z: 'psmlx', v: [['digital', 'Digital'], ['dials', 'Dials'], ['bars', 'Work hours']], max: 1 },
} satisfies Record<string, Meta>;
export type WType = keyof typeof WTYPES;

/** The page holds 8 small squares of widgets, and at most 8 cards. */
export const ROOM = 8, MAX_WIDGETS = 8;
/** The shape a new widget starts in. */
export const firstShape = (t: WType): Shape => (t === 'links' ? 'l' : WTYPES[t].z.includes('s') ? 's' : WTYPES[t].z[0]) as Shape;

/** How many of each type are on the page, and the room they take. Kept up to date by the widget code once it loads. */
export const widgetCounts: Partial<Record<WType, number>> & { total: number; used: number } = { total: 0, used: 0 };
