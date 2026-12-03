// Birthdays and events: one shared sync item (ev), read by the Birthdays and events widget and the Calendar.
import { put as store } from '../../core/store';
import { arr, daysTo, dayKey, isDay, parseDay, plusDays, str } from '../kit';

/** k: b birthday, a anniversary (both every year), e a one-off event. yr: count the years (age, years married). */
export interface Ev { n: string; k: 'b' | 'a' | 'e'; d: string; yr: boolean }
export const MAX_EV = 50;
export const KIND = { b: 'Birthday', a: 'Anniversary', e: 'Event' } as const;
export let evs: Ev[] = [];
export const cleanEv = (v: unknown): Ev[] =>
  arr(v).filter((e) => typeof e.n === 'string' && e.n.trim() && isDay(e.d)).slice(0, MAX_EV)
    .map((e) => ({ n: str(e.n, 40), k: e.k === 'b' || e.k === 'a' ? e.k : 'e', d: e.d as string, yr: e.yr === true }));
export function takeEv(data: Record<string, unknown>): boolean {
  if (!('ev' in data)) return false;
  const next = cleanEv(data.ev);
  if (JSON.stringify(next) === JSON.stringify(evs)) return false;
  evs = next;
  return true;
}
export const saveEv = (list: Ev[]) => {
  evs = list;
  store('ev', list);
};
/** When it next comes round: days from today, the date, and the years it marks. A past event has in = -1. */
export interface Next { ev: Ev; in: number; at: Date; years: number }
export function nextOf(ev: Ev): Next {
  const d = parseDay(ev.d);
  if (ev.k === 'e') return { ev, in: daysTo(ev.d) < 0 ? -1 : daysTo(ev.d), at: d, years: 0 };
  const now = parseDay(dayKey());
  let at = new Date(now.getFullYear(), d.getMonth(), d.getDate());
  if (at < now) at = new Date(now.getFullYear() + 1, d.getMonth(), d.getDate());
  return { ev, in: daysTo(dayKey(at)), at, years: at.getFullYear() - d.getFullYear() };
}
export const upcoming = (): Next[] => evs.map(nextOf).filter((x) => x.in >= 0).sort((a, b) => a.in - b.in);
/** Days the calendar marks: each birthday and anniversary this year and next, and each event. */
export function evDays(): Set<string> {
  const out = new Set<string>(), y = new Date().getFullYear();
  for (const ev of evs) {
    if (ev.k === 'e') out.add(ev.d);
    else for (const yy of [y - 1, y, y + 1]) out.add(`${yy}${ev.d.slice(4)}`);
  }
  return out;
}
export const whenIn = (n: number) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days`);
export const more = (x: Next) => (x.ev.yr && x.years > 0 ? (x.ev.k === 'b' ? `turns ${x.years}` : `${x.years} years`) : KIND[x.ev.k]);
export const plus = plusDays;
