// Weather, from Open-Meteo (free, no account or key). Off until you type your city, which Open-Meteo's own city
// search finds; never GPS. Asked at most every 30 minutes and only while a tab is open; offline it shows the last
// answer with when it came. Always fetched in °C and km/h, shown in the unit you pick.
import './more.css';
import { btn, col, field, grow, kick, mk, onEnter, put, row, s, str, type Face, type Widget } from '../kit';
import { seg } from '../widgets';
import { ago, forget, getJSON, offline, type Got } from './net';
import { cleanPlace, type Place } from './sun';

type D = { city: Place | null; unit: '' | 'c' | 'f' };
interface Wx {
  now: { t: number; feel: number; code: number; wind: number; rain: number; day: boolean; at: string };
  hours: [string, number, number, number][];
  days: [string, number, number, number, number][];
}
const F_LANDS = /-(US|LR|MM|BS|BZ|KY|PW)$/i;
const unitOf = (d: D) => d.unit || (F_LANDS.test(navigator.language) ? 'f' : 'c');
const deg = (c: number, u: string) => Math.round(u === 'f' ? (c * 9) / 5 + 32 : c) + '°';
// WMO weather codes: [words, icon]. Icons: s sun, p part cloud, c cloud, f fog, r rain, n snow, t storm.
const CODE: [number, string, string][] = [[0, 'Clear', 's'], [1, 'Mostly clear', 'p'], [2, 'Partly cloudy', 'p'], [3, 'Cloudy', 'c'], [48, 'Fog', 'f'], [57, 'Drizzle', 'r'], [67, 'Rain', 'r'], [77, 'Snow', 'n'], [82, 'Showers', 'r'], [86, 'Snow showers', 'n'], [99, 'Thunderstorm', 't']];
const kind = (code: number) => CODE.find(([c]) => code <= c) ?? CODE[CODE.length - 1];
const ICON: Record<string, string> = {
  s: '<circle cx="12" cy="12" r="4.5" fill="var(--sun)"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" stroke="var(--sun)" stroke-width="1.6" stroke-linecap="round"/>',
  m: '<path d="M15.5 4.5a7.5 7.5 0 1 0 4 12.8 6.2 6.2 0 0 1-4-12.8z" fill="var(--moonc)"/>',
  c: '<path d="M7 18.5h10.5a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.2A3.4 3.4 0 0 0 7 18.5z" fill="var(--cloud)"/>',
  f: '<path d="M4 9h16M6 13h12M4 17h16" stroke="var(--cloud)" stroke-width="1.8" stroke-linecap="round"/>',
};
ICON.p = '<circle cx="9" cy="9" r="3.6" fill="var(--sun)"/>' + ICON.c;
ICON.r = ICON.c.replace('18.5h', '15.5h').replace('A3.4 3.4 0 0 0 7 18.5', 'A3.4 3.4 0 0 0 7 15.5') + '<path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5" stroke="var(--rain)" stroke-width="1.6" stroke-linecap="round"/>';
ICON.n = ICON.r.replace(/var\(--rain\)/, 'var(--snow)');
ICON.t = ICON.r.replace(/<path d="M8\.5[^>]+>/, '<path d="M12.5 16.5l-2 3h3l-2 3" fill="none" stroke="var(--sun)" stroke-width="1.6" stroke-linejoin="round"/>');
const icon = (code: number, day: boolean, size: number) => {
  const i = mk('span', 'nw-wx'), k = kind(code)[2];
  i.innerHTML = `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" aria-hidden="true">${ICON[!day && (k === 's' || k === 'p') ? (k === 's' ? 'm' : 'c') : k]}</svg>`;
  return i;
};
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
/** Keeps only what the widget uses from Open-Meteo's answer, and drops a malformed one. */
export function readWx(j: unknown): Wx | null {
  const o = j as { current?: Record<string, unknown>; hourly?: Record<string, unknown[]>; daily?: Record<string, unknown[]> } | null;
  const c = o?.current, h = o?.hourly, d = o?.daily;
  if (!c || !h || !d || !Array.isArray(h.time) || !Array.isArray(d.time) || isNaN(num(c.temperature_2m))) return null;
  return {
    now: { t: num(c.temperature_2m), feel: num(c.apparent_temperature), code: num(c.weather_code), wind: num(c.wind_speed_10m), rain: num(c.precipitation), day: c.is_day !== 0, at: str(c.time, 16) },
    hours: h.time.slice(0, 72).map((t, i) => [str(t, 16), num(h.temperature_2m?.[i]), num(h.weather_code?.[i]), num(h.precipitation_probability?.[i])]),
    days: d.time.slice(0, 7).map((t, i) => [str(t, 10), num(d.temperature_2m_min?.[i]), num(d.temperature_2m_max?.[i]), num(d.weather_code?.[i]), num(d.precipitation_probability_max?.[i])]),
  };
}
const url = (p: Place) => `https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(2)}&longitude=${p.lon.toFixed(2)}&current=temperature_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day&hourly=temperature_2m,weather_code,precipitation_probability&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`;
const KEY = 'wx';
const DEMO: Wx = {
  now: { t: 24, feel: 25, code: 2, wind: 11, rain: 0, day: true, at: '' },
  hours: [1, 2, 3, 3, 2, 1].map((x, i) => [`2026-01-01T${11 + i}:00`, 24 + x, x - 1, i * 12]),
  days: [26, 24, 21, 23, 25].map((h, i) => [`2026-01-0${i + 1}`, h - 8, h, [2, 3, 61, 1, 0][i], 0]),
};const dayName = (k: string, i: number) => (i === 0 ? 'Today' : new Date(k + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' }));
const hourName = (k: string) => new Date(k).toLocaleTimeString(undefined, { hour: 'numeric' });

function paint(card: HTMLElement, w: Widget, got: Got<Wx>): void {
  const d = w.d as D, z = card.dataset.z, u = unitOf(d), x = got.v, n = x.now, [, words] = kind(n.code), t = (c: number) => deg(c, u);
  const i0 = Math.max(0, x.hours.findIndex(([k]) => k.slice(0, 13) === n.at.slice(0, 13))), hours = x.hours.slice(i0 + 1, i0 + 7), [, lo, hi] = x.days[0] ?? [];
  const stale = Date.now() - got.t > 2 * 36e5 ? s(ago(got.t), 'nw-stale') : null, city = d.city!.n;
  card.setAttribute('aria-label', `Weather in ${city}: ${t(n.t)}, ${words}, feels like ${t(n.feel)}. High ${t(hi)}, low ${t(lo)}.`);
  const hourStrip = (k: number) => row('nw-hrs', ...hours.slice(0, k).map(([hk, ht, hc, hp]) => col('nw-ctr nw-tight', s(hourName(hk)), icon(hc, true, 20), mk('b', '', t(ht)), hp >= 40 && mk('small', 'nw-rainp', hp + '%'))));
  const all = x.days.map((v) => v[1]).concat(x.days.map((v) => v[2])), lo0 = Math.min(...all), span = Math.max(1, Math.max(...all) - lo0);
  const week = (k: number) => col('nw-days', ...x.days.slice(0, k).map(([dk, dl, dh, dc], i) => {
    const b = mk('div', 'nw-dbar', mk('span'));
    Object.assign((b.firstChild as HTMLElement).style, { left: ((100 * (dl - lo0)) / span).toFixed(1) + '%', right: ((100 * (lo0 + span - dh)) / span).toFixed(1) + '%' });
    return row('nw-day', mk('span', 'nw-dn2', dayName(dk, i)), icon(dc, true, 18), s(t(dl), 'nw-r'), b, mk('b', '', t(dh)));
  }));
  if (z === 'c') return put(card, icon(n.code, n.day, 26), mk('div', 'nw-c1', t(n.t)));
  if (z === 'p') return put(card, icon(n.code, n.day, 34), col('nw-grow nw-tight', mk('div', 'nw-t', `${words} · ${city}`), s(stale ? ago(got.t) : `High ${t(hi)} · low ${t(lo)}`)), mk('div', 'nw-big md', t(n.t)));
  const head = row('', kick(city), grow(), icon(n.code, n.day, 22));
  if (z === 's') {
    if (w.v === 'hourly') return put(card, row('', kick(city), grow(), mk('b', '', t(n.t))), col('nw-grow nw-hcol', ...hours.slice(0, 4).map(([hk, ht, hc]) => row('nw-tight', s(hourName(hk), 'nw-grow'), icon(hc, true, 16), mk('b', '', t(ht))))), stale);
    if (w.v === 'week') return put(card, kick(city), week(4), stale);
    return put(card, head, mk('div', 'nw-big xl', t(n.t)), grow(), mk('div', 'nw-t', words), s(stale ? ago(got.t) : `High ${t(hi)} · low ${t(lo)}`));
  }
  const now = (big: string) => col('nw-tight', mk('div', 'nw-big ' + big, t(n.t)), mk('div', 'nw-t', words), s(`Feels like ${t(n.feel)}`));
  const facts = () => col('nw-tight nw-r', s(`High ${t(hi)} · low ${t(lo)}`), s(`Wind ${Math.round(u === 'f' ? n.wind / 1.609 : n.wind)} ${u === 'f' ? 'mph' : 'km/h'}`), s(`Rain ${n.rain} mm`));
  if (z === 'm') {
    if (w.v === 'hourly') return put(card, row('', kick(city), grow(), mk('b', '', `${t(n.t)} ${words}`)), hourStrip(6), stale);
    if (w.v === 'week') return put(card, row('nw-fill nw-gap', col('nw-tight', kick(city), icon(n.code, n.day, 40), mk('div', 'nw-big md', t(n.t))), week(4)), stale);
    return put(card, head, row('nw-fill', now('xl'), grow(), facts()), stale);
  }
  put(card, head, row('', now('xl'), grow(), facts()), hourStrip(6), week(w.v === 'now' ? 3 : 5), grow(), s(stale ? ago(got.t) : 'Weather by Open-Meteo', 'nw-credit'));
}
async function load(card: HTMLElement, w: Widget): Promise<void> {
  const d = w.d as D;
  const got = await getJSON(KEY, url(d.city!), 30 * 6e4, readWx);
  if (!got) return put(card.querySelector('.nw-wbody') ?? card, s(offline() ? 'Offline is on in Settings, Privacy.' : 'Weather could not be loaded. It will try again soon.'));
  card.replaceChildren();
  paint(card, w, got);
}
const face: Face = {
  tick: 'min',
  clean: (d) => ({ city: cleanPlace(d.city), unit: d.unit === 'c' || d.unit === 'f' ? d.unit : '' }),
  removed: () => void forget([KEY]),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z;
    if (!d.city) {
      card.setAttribute('aria-label', 'Weather, no city yet');
      if (z === 'c') return put(card, btn('nw-c2 nw-acc', 'City', () => ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus(), 'Type your city for the weather'));
      return put(card, kick('Weather'), z !== 'p' && s('Type your city to see the weather. Nothing goes online until you do.'), z !== 'p' && grow(), btn('w-btn2', 'Type your city', () => ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus()));
    }
    if (ctx.demo) return paint(card, w, { t: Date.now(), v: DEMO });
    put(card, mk('div', 'nw-wbody'));
    void load(card, w);
  },
  edit(box, w, ctx) {
    const d = w.d as D, f = field({ maxLength: 60, placeholder: 'Your city, such as Dhaka' }, 'City'), list = mk('ul', 'w-list'), err = mk('p', 'nw-s');
    err.setAttribute('aria-live', 'polite');
    const pick = (p: Place) => {
      d.city = p;
      void forget([KEY]);
      ctx.save(w);
      ctx.all().filter((o) => o.type === 'weather' || o.type === 'sky' || o.type === 'prayer').forEach((o) => ctx.redraw(o));
      ctx.edit(w);
    };
    const find = async () => {
      const q = f.value.trim();
      if (!q) return f.focus();
      err.textContent = 'Looking…';
      type R = { name: string; latitude: number; longitude: number; country?: string; admin1?: string; timezone?: string };
      const got = await getJSON<R[]>('geo', `https://geocoding-api.open-meteo.com/v1/search?count=5&language=${encodeURIComponent(navigator.language.slice(0, 2))}&name=${encodeURIComponent(q)}`, 0,
        (j) => (Array.isArray((j as { results?: R[] }).results) ? (j as { results: R[] }).results.slice(0, 5) : []));
      void forget(['geo']);
      const rs = got?.v ?? [];
      err.textContent = got ? (rs.length ? '' : 'No place by that name. Try the nearest big city.') : 'Could not reach Open-Meteo. Are you online?';
      list.replaceChildren(...rs.map((r) => mk('li', 'w-item', btn('w-link nw-grow', [r.name, r.admin1, r.country].filter(Boolean).join(', '), () =>
        pick({ n: str(r.name, 40), lat: +r.latitude.toFixed(3), lon: +r.longitude.toFixed(3), ...(r.timezone ? { tz: r.timezone } : {}) })))));
      list.querySelector<HTMLElement>('button')?.focus();
    };
    onEnter(f, () => void find());
    put(box, kick('City'), d.city && s(`Showing ${d.city.n}.`), f, row('', btn('w-btn2 primary', 'Find', () => void find()), d.city && btn('w-btn2', 'Turn off', () => {
      d.city = null;
      void forget([KEY]);
      ctx.save(w);
      ctx.redraw(w);
      ctx.edit(w);
    })), err, list,
    kick('Unit'), seg('nwx-u', 'Unit', [['', 'Automatic'], ['c', '°C'], ['f', '°F']], d.unit, (v) => ((d.unit = v as D['unit']), ctx.save(w), ctx.redraw(w))),
    mk('p', 'nw-s', 'Weather by Open-Meteo. Only your city\'s position is sent, at most every 30 minutes while a tab is open.'));
  },
};
export default face;
