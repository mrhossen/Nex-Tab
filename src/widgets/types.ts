// What the settings panel needs to know about widgets, without loading the widget code.

export const WTYPES = {
  note: { name: 'Sticky note', max: 3, w: 240, h: 200, min: [170, 120] },
  todo: { name: 'To-do list', max: 1, w: 260, h: 250, min: [200, 150] },
  focus: { name: "Today's focus", max: 1, w: 280, h: 140, min: [200, 120] },
  countdown: { name: 'Countdown', max: 3, w: 220, h: 150, min: [170, 120] },
  timer: { name: 'Focus timer', max: 1, w: 230, h: 190, min: [200, 170] },
  habits: { name: 'Habit dots', max: 1, w: 270, h: 230, min: [220, 150] },
  lines: { name: 'Your own lines', max: 1, w: 270, h: 150, min: [190, 110] },
  year: { name: 'Year progress', max: 1, w: 240, h: 130, min: [190, 120] },
  links: { name: 'Project links', max: 1, w: 300, h: 300, min: [230, 190] },
} as const;
export type WType = keyof typeof WTYPES;
export const MAX_WIDGETS = 3;

/** How many of each type are on the page. Kept up to date by the widget code once it loads. */
export const widgetCounts: Partial<Record<WType, number>> & { total: number } = { total: 0 };
