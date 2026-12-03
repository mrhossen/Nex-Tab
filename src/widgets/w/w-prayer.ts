// Prayer times, worked out here from the place and the date with the same sun math as Moon and sun. No network,
// no location permission, no sound and no notifications: the next prayer shows on the page only.
import './more.css';
import { clamp, col, grow, kick, mk, put, row, s, type Face, type Widget } from '../kit';
import { seg } from '../widgets';
import { cleanPlace, dayAt, placeOf, tAt, ymd, type Place } from './sun';
import { placeEdit } from './w-sky';

/** Fajr and Isha angles, or Isha as minutes after Maghrib. */
const METHODS: Record<string, [string, number, number, number?]> = {
  karachi: ['Karachi', 18, 18], mwl: ['Muslim World League', 18, 17], isna: ['ISNA', 15, 15], egypt: ['Egypt', 19.5, 17.5], makkah: ['Umm al-Qura', 18.5, 0, 90], gulf: ['Gulf', 19.5, 0, 90],
};
const NAMES = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
type D = { place: Place | null; method: string; asr: 'hanafi' | 'std'; adj: number[]; hijri: number };
export function times(P: Place, d: D, plus = 0): number[] {
  const t = dayAt(P, ymd(P.tz, plus)), [, fa, ia, im] = METHODS[d.method] ?? METHODS.karachi;
  const list = [t.before(fa), t.rise, t.noon + 6e4, t.asr(d.asr === 'hanafi' ? 2 : 1), t.set, im ? t.set + im * 6e4 : t.after(ia)];
  return list.map((x, i) => x + (d.adj[i] ?? 0) * 6e4);
}
const left = (ms: number) => {
  const m = Math.ceil(ms / 6e4);
  return m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h ${m % 60} min`;
};
function hijri(d: D): string {
  try {
    return new Date(Date.now() + d.hijri * 864e5).toLocaleDateString(undefined, { calendar: 'islamic-umalqura', day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return '';
  }
}
const face: Face = {
  tick: 'min',
  clean: (d) => ({
    place: cleanPlace(d.place), method: typeof d.method === 'string' && d.method in METHODS ? d.method : 'karachi', asr: d.asr === 'std' ? 'std' : 'hanafi',
    adj: Array.from({ length: 6 }, (_, i) => clamp(Math.round(Number((d.adj as unknown[] | undefined)?.[i]) || 0), -30, 30)), hijri: clamp(Math.round(Number(d.hijri) || 0), -1, 1),
  }),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, body = mk('div', 'nw-wbody');
    put(card, body);
    void placeOf(w, ctx.all()).then((P) => {
      if (!P) return put(body, kick('Prayer times'), s('Set your place under Edit.'));
      const now = Date.now(), T = times(P, d);
      let i = [0, 2, 3, 4, 5].find((k) => T[k] > now) ?? -1;
      const at = i < 0 ? times(P, d, 1)[0] : T[i];
      if (i < 0) i = 0;
      const name = NAMES[i], when = tAt(at, P.tz), soon = left(at - now);
      card.setAttribute('aria-label', `Prayer times in ${P.n}. Next is ${name} at ${when}, ${soon}`);
      if (z === 'c') return put(body, mk('div', 'nw-c2 nw-acc', name), mk('div', 'nw-c1', when.replace(/\s?[AP]M$/i, '')));
      if (z === 'p') return put(body, col('nw-grow nw-tight', kick(`Next · ${name}`), mk('div', 'nw-t lg', when)), s(soon, 'nw-r'));
      const list = (n: number) => mk('div', 'nw-pt', ...NAMES.map((nm, k) => mk('div', 'nw-pt-r' + (k === i && T[k] > now - 864e5 ? ' on' : '') + (k === 1 ? ' sub' : ''), mk('span', '', nm), mk('b', '', tAt(T[k], P.tz)))).slice(0, n));
      const bar = () => {
        const b = mk('div', 'nw-pday'), d0 = T[0] - 36e5, span = T[5] + 36e5 - d0, pc = (t: number) => ((100 * (t - d0)) / span).toFixed(1) + '%';
        NAMES.forEach((nm, k) => {
          const m = mk('i', k === i ? 'on' : '');
          m.style.left = pc(T[k]);
          m.title = `${nm} ${tAt(T[k], P.tz)}`;
          b.append(m);
        });
        if (now > d0 && now < d0 + span) {
          const n = mk('span');
          n.style.left = pc(now);
          b.append(n);
        }
        return b;
      };
      const next = () => col('nw-tight', kick(`Next · ${name}`), mk('div', 'nw-big ' + (z === 's' ? 'md' : 'xl'), when.replace(/\s?([AP]M)$/i, '')), s(soon));
      if (z === 's') {
        if (w.v === 'list') return put(body, kick(P.n), list(6));
        if (w.v === 'day') return put(body, next(), grow(), bar(), s(`Maghrib ${tAt(T[4], P.tz)}`));
        return put(body, next(), grow(), s(P.n), s(hijri(d)));
      }
      if (z === 'm') {
        if (w.v === 'day') return put(body, row('', kick(`${name} ${soon}`), s(P.n, 'nw-r nw-grow')), mk('div', 'nw-fill'), bar(), row('nw-pax', ...[0, 2, 3, 4, 5].map((k) => col('nw-tight' + (k === i ? ' nw-acc' : ''), s(NAMES[k]), mk('b', '', tAt(T[k], P.tz).replace(/\s?[AP]M$/i, ''))))));
        return put(body, row('nw-fill nw-gap', next(), list(6)));
      }
      put(body, next(), w.v === 'day' ? bar() : list(6), grow(), s(`${P.n} · ${METHODS[d.method][0]}, Asr ${d.asr === 'hanafi' ? 'Hanafi' : 'standard'}`), s(hijri(d)));
    });
  },
  edit(box, w, ctx) {
    const d = w.d as D, again = () => (ctx.save(w), ctx.redraw(w));
    const adj = mk('div', 'nw-adj');
    NAMES.forEach((nm, k) => {
      const f = Object.assign(mk('input', 'w-field'), { type: 'number', min: '-30', max: '30', value: String(d.adj[k]) });
      f.setAttribute('aria-label', `${nm}, minutes to add or take away`);
      f.addEventListener('change', () => ((d.adj[k] = clamp(Math.round(+f.value || 0), -30, 30)), (f.value = String(d.adj[k])), again()));
      adj.append(mk('label', '', mk('span', '', nm), f));
    });
    const method = mk('select', 'w-field');
    method.setAttribute('aria-label', 'Method');
    for (const [k, [n]] of Object.entries(METHODS)) method.append(Object.assign(mk('option', '', n), { value: k, selected: k === d.method }));
    method.addEventListener('change', () => ((d.method = method.value), again()));
    put(box, ...placeEdit(w as Widget, ctx, 'With no place set, it uses Weather\'s city, or the main city of your time zone.'),
      kick('Method'), method,
      kick('Asr'), seg('nwpr-a', 'Asr', [['hanafi', 'Hanafi'], ['std', 'Standard']], d.asr, (v) => ((d.asr = v as D['asr']), again())),
      kick('Minutes to add or take away'), adj,
      kick('Hijri date'), seg('nwpr-h', 'Hijri date', [['-1', '−1 day'], ['0', 'As is'], ['1', '+1 day']], String(d.hijri), (v) => ((d.hijri = +v), again())));
  },
};
export default face;
