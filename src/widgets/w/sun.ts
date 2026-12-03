// Sun, moon and prayer times, worked out on this computer from the date and the place. The sun's place uses the
// usual low-precision formulas (good to about a minute); the moon's phase uses its mean cycle (good to about a day/4).
// Also where you are: a typed place, Weather's city, or your time zone's main city from a small table.
import type { Widget } from '../kit';

const R = Math.PI / 180;
const sin = (d: number) => Math.sin(d * R), cos = (d: number) => Math.cos(d * R), tan = (d: number) => Math.tan(d * R);
const fix = (a: number, b: number) => ((a % b) + b) % b;
export interface Place { n: string; lat: number; lon: number; tz?: string }

/** The place's own date today, as y, m (0-11), d. */
export function ymd(tz?: string, plus = 0): [number, number, number] {
  const now = new Date(Date.now() + plus * 864e5);
  if (!tz) return [now.getFullYear(), now.getMonth(), now.getDate()];
  try {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: tz, year: 'numeric', month: 'numeric', day: 'numeric' }).formatToParts(now).map((x) => [x.type, +x.value]));
    return [p.year, p.month - 1, p.day];
  } catch {
    return [now.getFullYear(), now.getMonth(), now.getDate()];
  }
}
function sunAt(jd: number) {
  const D = jd - 2451545, g = fix(357.529 + 0.98560028 * D, 360), q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D;
  const ra = fix(Math.atan2(cos(e) * sin(L), cos(L)) / R / 15, 24);
  return { decl: Math.asin(sin(e) * sin(L)) / R, eqt: q / 15 - ra };
}
/** Times of the day at a place, as instants (ms). NaN where the sun never reaches that angle. */
export function dayAt(p: Place, [y, m, d]: [number, number, number]) {
  const jd = Date.UTC(y, m, d) / 864e5 + 2440587.5 - p.lon / 360, s = sunAt(jd + 0.5);
  const noon = fix(12 - s.eqt, 24) - p.lon / 15, at = (h: number) => Date.UTC(y, m, d) + h * 36e5;
  /** Hours from noon until the sun is a degrees below (or above, if negative) the horizon. */
  const V = (a: number) => Math.acos((-sin(a) - sin(s.decl) * sin(p.lat)) / (cos(s.decl) * cos(p.lat))) / R / 15;
  const asr = (f: number) => {
    const a = -Math.atan(1 / (f + tan(Math.abs(p.lat - s.decl)))) / R;
    return at(noon + V(a));
  };
  return { noon: at(noon), rise: at(noon - V(0.833)), set: at(noon + V(0.833)), before: (a: number) => at(noon - V(a)), after: (a: number) => at(noon + V(a)), asr, polar: isNaN(V(0.833)) ? (sin(p.lat) * sin(s.decl) > 0 ? 'up' : 'down') : '' };
}
/** The moon: age in its cycle (0 new, 0.5 full), how much is lit, and days to the next full and new moon. */
export function moon(t = Date.now()) {
  const L = 29.530588853, age = fix((t / 864e5 + 2440587.5 - 2451550.1) / L, 1);
  return { age, lit: (1 - Math.cos(2 * Math.PI * age)) / 2, toFull: fix(0.5 - age, 1) * L, toNew: fix(1 - age, 1) * L || L };
}
export const PHASES = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
export const phaseName = (age: number) => PHASES[Math.round(age * 8) % 8];
/** A drawn moon: the lit part as a path on a 40 px disc. */
export function moonSvg(age: number, size: number): string {
  const r = 18, x = Math.abs(r * Math.cos(2 * Math.PI * age)).toFixed(2), wax = age < 0.5, cres = age < 0.25 || age > 0.75;
  const lit = `M20 2A${r} ${r} 0 0 ${wax ? 1 : 0} 20 38A${x} ${r} 0 0 ${wax === cres ? 0 : 1} 20 2z`;
  return `<svg width="${size}" height="${size}" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="${r}" fill="var(--moon-dark)"/><path d="${lit}" fill="var(--moon-lit)"/></svg>`;
}

export const HERE_TZ = (() => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
  } catch {
    return '';
  }
})();
let table: Map<string, [number, number]> | null = null;
export async function places(): Promise<Map<string, [number, number]>> {
  if (table) return table;
  const src = (await import('./wd-places')).default;
  table = new Map();
  for (const grp of src.split('|')) {
    const [area, list] = grp.split(':');
    for (const e of list.split(';')) {
      const m = /^(.+?)(-?[\d.]+),(-?[\d.]+)$/.exec(e);
      if (m) table.set(`${area}/${m[1]}`, [+m[2], +m[3]]);
    }
  }
  return table;
}
const city = (tz: string) => tz.split('/').pop()!.replace(/_/g, ' ');
/** Reads a typed place: "23.7, 90.4", or a city whose time zone is in the table ("Dhaka", "New York"). */
export async function findPlace(text: string): Promise<Place | null> {
  const c = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  if (c && Math.abs(+c[1]) <= 90 && Math.abs(+c[2]) <= 180) return { n: `${(+c[1]).toFixed(2)}, ${(+c[2]).toFixed(2)}`, lat: +c[1], lon: +c[2] };
  const want = text.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!want) return null;
  for (const [tz, [lat, lon]] of await places()) if (city(tz).toLowerCase() === want) return { n: city(tz), lat, lon, tz };
  return null;
}
/** Where this widget is: its own typed place, Weather's city, or the time zone's main city (Dhaka for Asia/Dhaka). */
export async function placeOf(w: Widget, all: Widget[]): Promise<Place | null> {
  const own = w.d.place as Place | null;
  if (own) return own;
  const wx = all.find((x) => x.type === 'weather')?.d.city as Place | null | undefined;
  if (wx) return wx;
  const at = (await places()).get(HERE_TZ);
  return at ? { n: city(HERE_TZ), lat: at[0], lon: at[1], tz: HERE_TZ } : null;
}
export const cleanPlace = (v: unknown): Place | null => {
  const p = v as Place | null;
  return p && typeof p === 'object' && typeof p.n === 'string' && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180
    ? { n: p.n.slice(0, 40), lat: +p.lat, lon: +p.lon, ...(typeof p.tz === 'string' && p.tz.length < 40 ? { tz: p.tz } : {}) }
    : null;
};
/** A time at the place, in its own time zone when known. */
export const tAt = (t: number, tz?: string) => {
  if (isNaN(t)) return '–';
  try {
    return new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', ...(tz ? { timeZone: tz } : {}) });
  } catch {
    return new Date(t).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  }
};
