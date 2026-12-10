// Exchange rate. Off until you pick your pairs; then it asks one free source at most every hour while a tab is open,
// and works offline with the last rates. The free sources give no history, so the chart uses the rates this widget
// kept itself, one a day for two weeks (chrome.storage.local, never synced). Wise, Google and Xe are links only.
import './more.css';
import { btn, col, dayKey, field, grow, kick, mk, onEnter, put, row, s, type Face, type Widget } from '../kit';
import { seg } from '../widgets';
import { ago, forget, getJSON, offline, type Got } from './net';

type Rates = Record<string, number>;
type D = { pairs: [string, string][]; src: string; amt: number };
const SRC: Record<string, [string, string, (j: unknown) => Rates | null]> = {
  er: ['Mid-market (ExchangeRate-API)', 'https://open.er-api.com/v6/latest/USD', (j) => ((j as { result?: string }).result === 'success' ? up((j as { rates: Rates }).rates) : null)],
  fa: ['Currency API', 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', (j) => up((j as { usd?: Rates }).usd)],
  ecb: ['ECB (Frankfurter)', 'https://api.frankfurter.app/latest?from=USD', (j) => {
    const r = up((j as { rates?: Rates }).rates);
    return r && { ...r, USD: 1 };
  }],
};
/** Upper-case codes with a sane number, at most 300. */
function up(r: unknown): Rates | null {
  if (!r || typeof r !== 'object') return null;
  const o: Rates = {};
  for (const [k, v] of Object.entries(r).slice(0, 400)) if (/^[a-z]{3}$/i.test(k) && typeof v === 'number' && v > 0 && Number.isFinite(v)) o[k.toUpperCase()] = v;
  return Object.keys(o).length > 5 ? o : null;
}
const HIST = 'fxh';
const pk = ([a, b]: [string, string]) => a + b;
const rateOf = (R: Rates, [a, b]: [string, string]) => (R[a] && R[b] ? R[b] / R[a] : NaN);
const fmt = (v: number, max = 4) => (isNaN(v) ? '–' : v.toLocaleString(undefined, { maximumFractionDigits: v >= 100 ? 2 : max, minimumFractionDigits: v >= 100 ? 2 : 0 }));
const money = (v: number, c: string) => {
  try {
    return v.toLocaleString(undefined, { style: 'currency', currency: c, maximumFractionDigits: 2 });
  } catch {
    return `${fmt(v)} ${c}`;
  }
};
const CODES = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf: (k: string) => string[] }).supportedValuesOf('currency');
  } catch {
    return ['USD', 'EUR', 'GBP', 'BDT', 'INR'];
  }
})();
const cname = (c: string) => {
  try {
    return new Intl.DisplayNames(undefined, { type: 'currency' }).of(c) ?? c;
  } catch {
    return c;
  }
};
type H = Record<string, [string, number][]>;
/** Keeps one rate a day per pair, for two weeks. */
async function keep(pairs: [string, string][], R: Rates): Promise<H> {
  const h = ((await chrome.storage.local.get(HIST))[HIST] ?? {}) as H, today = dayKey();
  for (const p of pairs) {
    const v = rateOf(R, p);
    if (isNaN(v)) continue;
    h[pk(p)] = [...(h[pk(p)] ?? []).filter(([d]) => d !== today), [today, v] as [string, number]].slice(-14);
  }
  await chrome.storage.local.set({ [HIST]: h });
  return h;
}
const weekAgo = (h: H, p: [string, string]) => h[pk(p)]?.find(([d]) => d >= dayKey(new Date(Date.now() - 7 * 864e5)))?.[1];
const change = (now: number, then?: number) => {
  if (!then || isNaN(now) || then === now) return null;
  const c = ((now - then) / then) * 100, e = mk('small', c > 0 ? 'nw-up' : 'nw-down', `${c > 0 ? '▲' : '▼'} ${Math.abs(c).toFixed(1)}%`);
  e.title = 'Change this week';
  return e;
};
function spark(pts: number[], wd: number, ht: number): HTMLElement {
  const box = mk('div', 'nw-spark'), lo = Math.min(...pts), span = Math.max(...pts) - lo || 1;
  const xy = pts.map((v, i) => `${((i / Math.max(1, pts.length - 1)) * (wd - 4) + 2).toFixed(1)},${(ht - 3 - ((v - lo) / span) * (ht - 6)).toFixed(1)}`).join(' ');
  box.innerHTML = pts.length < 2 ? '' : `<svg width="${wd}" height="${ht}" viewBox="0 0 ${wd} ${ht}" aria-hidden="true"><polyline points="${xy}" fill="none" stroke="var(--wa)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
  return box;
}

function paint(card: HTMLElement, w: Widget, got: Got<Rates>, h: H, all: Record<string, Got<Rates> | null>): void {
  const d = w.d as D, z = card.dataset.z, R = got.v, P = d.pairs, [a0, b0] = P[0], r0 = rateOf(R, P[0]), stale = Date.now() - got.t > 26 * 36e5 ? s(ago(got.t), 'nw-stale') : null;
  card.setAttribute('aria-label', `Exchange rate. ${P.map((p) => `1 ${p[0]} is ${fmt(rateOf(R, p))} ${p[1]}`).join('. ')}`);
  if (z === 'c') return put(card, mk('div', 'nw-c2 nw-acc', b0), mk('div', 'nw-c1', fmt(r0, 2)));
  if (z === 'p') return put(card, col('nw-grow nw-tight', kick(`${a0} → ${b0}`), mk('div', 'nw-t lg', fmt(r0))), change(r0, weekAgo(h, P[0])), stale);
  const pairRow = (p: [string, string]) => row('nw-fxr', mk('span', 'nw-grow nw-el', mk('b', '', p[0]), z === 's' ? `/${p[1]}` : ` → ${p[1]}`), mk('b', '', fmt(rateOf(R, p))), z !== 's' && change(rateOf(R, p), weekAgo(h, p)));
  const links = () => row('nw-fxl', s('Open in'), ...[['Wise', `https://wise.com/gb/currency-converter/${a0.toLowerCase()}-to-${b0.toLowerCase()}-rate`], ['Google', `https://www.google.com/search?q=${a0}+to+${b0}`], ['Xe', `https://www.xe.com/currencyconverter/convert/?Amount=1&From=${a0}&To=${b0}`]]
    .map(([n, u]) => Object.assign(mk('a', 'w-link', n), { href: u, target: '_blank', rel: 'noopener noreferrer' })));
  const foot = () => s(ago(got.t), 'nw-credit');
  if (w.v === 'convert') {
    const f = Object.assign(mk('input', 'nw-calc-in'), { type: 'text', inputMode: 'decimal', value: fmt(d.amt), autocomplete: 'off' });
    f.setAttribute('aria-label', `Amount in ${a0}`);
    const out = mk('div', 'nw-big md'), set = (v: number) => {
      d.amt = v;
      out.textContent = money(v * r0, b0);
    };
    f.addEventListener('input', () => set(+f.value.replace(/[^\d.]/g, '') || 0));
    set(d.amt);
    const quick = row('nw-tight', ...[1, 10, 100, 1000].map((n) => btn('w-mode', String(n), () => ((f.value = String(n)), set(n)))));
    return put(card, kick(`${a0} → ${b0}`), row('nw-tight', f, s(a0)), out, z !== 's' && quick, grow(), s(`1 ${a0} = ${fmt(r0)} ${b0}`), z === 'l' && links());
  }
  if (w.v === 'chart') {
    const pts = (h[pk(P[0])] ?? []).map(([, v]) => v);
    return put(card, row('', kick(`${a0} → ${b0}`), grow(), change(r0, weekAgo(h, P[0]))), mk('div', 'nw-big ' + (z === 's' ? 'md' : 'xl'), fmt(r0)),
      pts.length > 1 ? spark(pts, z === 's' ? 128 : 296, z === 'l' ? 130 : 44) : s('The chart fills in as the widget keeps a rate each day.'), grow(), s(pts.length > 1 ? `Last ${pts.length} days` : ''), z === 'l' && links());
  }
  if (w.v === 'compare') {
    const rows = Object.entries(SRC).map(([k, [n]]) => row('nw-fxr', mk('span', 'nw-grow nw-el', n), mk('b', '', all[k] ? fmt(rateOf(all[k]!.v, P[0])) : '–')));
    return put(card, kick(`1 ${a0} in ${b0}`), ...rows, grow(), z === 'l' && links());
  }
  if (z === 's') return put(card, kick('Exchange rate'), ...P.slice(0, 4).map(pairRow), grow(), foot());
  const head = row('', kick('Exchange rate'), grow(), foot());
  if (z === 'm') return put(card, head, ...P.slice(0, 4).map(pairRow));
  put(card, head, ...P.map(pairRow), mk('div', 'nw-rule'), s(`${a0} → ${b0}, two weeks`), spark((h[pk(P[0])] ?? []).map(([, v]) => v), 296, 56), grow(), links());
}
const face: Face = {
  tick: 'min',
  clean: (d) => ({
    pairs: (Array.isArray(d.pairs) ? d.pairs : []).filter((p): p is [string, string] => Array.isArray(p) && p.length === 2 && p.every((c) => typeof c === 'string' && /^[A-Z]{3}$/.test(c))).slice(0, 4),
    src: typeof d.src === 'string' && d.src in SRC ? d.src : 'er',
    amt: typeof d.amt === 'number' && d.amt >= 0 && d.amt < 1e12 ? d.amt : 100,
  }),
  removed: () => void forget(Object.keys(SRC).map((k) => 'fx_' + k)).then(() => chrome.storage.local.remove(HIST)),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z;
    if (!d.pairs.length) {
      card.setAttribute('aria-label', 'Exchange rate, no pairs yet');
      if (z === 'c') return put(card, btn('nw-c2 nw-acc', 'Pick', () => ctx.edit(w), 'Pick currencies for the exchange rate'));
      return put(card, kick('Exchange rate'), z !== 'p' && s('Pick the currencies you want. Nothing goes online until you do.'), z !== 'p' && grow(), btn('w-btn2', 'Pick currencies', () => ctx.edit(w)?.querySelector<HTMLElement>('select')?.focus()));
    }
    if (ctx.demo) {
      const R: Rates = { USD: 1, EUR: 0.92, GBP: 0.79, BDT: 122.1, INR: 84.4, JPY: 151.3 }, g = { t: Date.now(), v: R };
      const h: H = Object.fromEntries(d.pairs.map((p) => [pk(p), Array.from({ length: 14 }, (_, i) => [String(i), rateOf(R, p) * (1 + Math.sin(i / 2) * 0.006 - (13 - i) * 0.0008)] as [string, number])]));
      return paint(card, w, g, h, { er: g, fa: { t: 0, v: { ...R, BDT: 121.8, EUR: 0.921 } }, ecb: { t: 0, v: { ...R, BDT: NaN } } });
    }
    put(card, mk('div', 'nw-wbody'));
    void (async () => {
      const get = (k: string) => getJSON('fx_' + k, SRC[k][1], 36e5, SRC[k][2]);
      const got = await get(d.src), all = w.v === 'compare' ? Object.fromEntries(await Promise.all(Object.keys(SRC).map(async (k) => [k, k === d.src ? got : await get(k)]))) : {};
      if (!got) return put(card.querySelector('.nw-wbody') ?? card, kick('Exchange rate'), s(navigator.onLine && !offline() ? 'Rates could not be loaded. It will try again in a while.' : 'Offline. Rates show once you are back online.'));
      const h = await keep(d.pairs, got.v);
      card.replaceChildren();
      paint(card, w, got, h, all);
    })();
  },
  edit(box, w, ctx) {
    const d = w.d as D, again = () => (ctx.save(w), ctx.redraw(w), ctx.edit(w));
    const sel = (label: string, v: string) => {
      const e = mk('select', 'w-field');
      e.setAttribute('aria-label', label);
      for (const c of CODES) e.append(Object.assign(mk('option', '', `${c} · ${cname(c)}`), { value: c, selected: c === v }));
      return e;
    };
    const list = mk('ul', 'w-list');
    d.pairs.forEach((p, i) => {
      const x = btn('w-x', '×', () => (d.pairs.splice(i, 1), again()), `Remove ${p[0]} to ${p[1]}`);
      list.append(mk('li', 'w-item', mk('span', 'nw-grow', `${p[0]} → ${p[1]}`), x));
    });
    const from = sel('From', 'USD'), to = sel('To', /-BD$/i.test(navigator.language) ? 'BDT' : 'EUR'), amt = field({ inputMode: 'decimal', value: String(d.amt), maxLength: 12 }, 'Amount for Convert');
    amt.addEventListener('change', () => ((d.amt = Math.max(0, +amt.value.replace(/[^\d.]/g, '') || 0)), ctx.save(w), ctx.redraw(w)));
    onEnter(amt, () => amt.blur());
    put(box, kick('Pairs'), d.pairs.length > 0 && list, d.pairs.length < 4 && row('nw-tight', from, to), d.pairs.length < 4 && btn('w-btn2 primary', 'Add pair', () => {
      if (from.value === to.value || d.pairs.some((p) => pk(p) === from.value + to.value)) return;
      d.pairs.push([from.value, to.value]);
      again();
    }), kick('Source'), seg('nwf-s', 'Source', Object.entries(SRC).map(([k, [n]]) => [k, n.split(' (')[0], n]), d.src, (v) => ((d.src = v), ctx.save(w), ctx.redraw(w))),
    s('Mid-market rates are close to Wise before its fee. The ECB has no BDT. Checked at most hourly while a tab is open.'),
    kick('Amount for Convert'), amt);
  },
};
export default face;
