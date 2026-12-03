// Moon and sun: the moon's phase and the next full and new moon, and sunrise, sunset and the sun on its arc.
// All worked out here from the date and the place; nothing goes online.
import './more.css';
import { btn, col, field, grow, kick, mk, onEnter, put, row, s, type Face } from '../kit';
import { cleanPlace, dayAt, findPlace, moon, moonSvg, phaseName, placeOf, tAt, ymd, type Place } from './sun';

const days = (n: number) => (n < 1 ? 'today' : Math.round(n) === 1 ? 'tomorrow' : `in ${Math.round(n)} days`);
const long = (ms: number) => `${Math.floor(ms / 36e5)} h ${Math.round((ms % 36e5) / 6e4)} min`;
/** The sun's arc, with the sun where it is now (or below the line at night). */
function arc(p: number, w: number): HTMLElement {
  const box = mk('div', 'nw-arc'), x = 6 + (w - 12) * Math.min(1, Math.max(0, p)), h = w * 0.42, y = 4 + h - Math.sin(Math.PI * Math.min(1, Math.max(0, p))) * h;
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h + 12}" width="${w}" height="${h + 12}" aria-hidden="true"><path d="M6 ${h + 4}Q${w / 2} ${4 - h} ${w - 6} ${h + 4}" fill="none" stroke="var(--seg-track)" stroke-width="2" stroke-dasharray="3 4"/><line x1="0" x2="${w}" y1="${h + 4}" y2="${h + 4}" stroke="var(--seg-track)"/>${p >= 0 && p <= 1 ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="6" fill="oklch(.82 .15 80)"/>` : ''}</svg>`;
  return box;
}
const face: Face = {
  tick: 'min',
  clean: (d) => ({ place: cleanPlace(d.place) }),
  draw(card, w, ctx) {
    const z = card.dataset.z, v = w.v, M = moon(), icon = (n: number) => {
      const i = mk('span', 'nw-moon');
      i.innerHTML = moonSvg(M.age, n);
      return i;
    };
    const moonLine = `${phaseName(M.age)}, ${Math.round(M.lit * 100)}% lit`;
    card.setAttribute('aria-label', `Moon and sun. ${moonLine}`);
    if (v === 'moon') {
      if (z === 'c') return put(card, icon(46));
      if (z === 'p') return put(card, icon(40), col('nw-grow nw-tight', mk('div', 'nw-t', phaseName(M.age)), s(`${Math.round(M.lit * 100)}% lit`)), s(`Full ${days(M.toFull)}`, 'nw-r'));
      if (z === 's') return put(card, kick('Moon'), row('nw-fill nw-center', icon(66)), mk('div', 'nw-t', phaseName(M.age)), s(`${Math.round(M.lit * 100)}% lit · full ${days(M.toFull)}`));
      return put(card, row('nw-fill nw-gap', row('nw-hero', icon(104)), col('nw-grow', kick('Moon tonight'), mk('div', 'nw-t lg', phaseName(M.age)), s(`${Math.round(M.lit * 100)}% lit`), grow(), s(`Full moon ${days(M.toFull)}`), s(`New moon ${days(M.toNew)}`))));
    }
    // The sun needs the place, which may need the time zone table first.
    const body = mk('div', 'nw-wbody');
    put(card, body);
    void placeOf(w, ctx.all()).then((P) => {
      if (!P) return put(body, kick('Sun'), s('Set your place under Edit.'));
      const today = dayAt(P, ymd(P.tz)), now = Date.now(), p = (now - today.rise) / (today.set - today.rise);
      const up = today.polar === 'up' ? 'Sun up all day' : today.polar === 'down' ? 'Sun down all day' : '';
      const nextT = up ? '' : now < today.rise ? `Sunrise ${tAt(today.rise, P.tz)}` : now < today.set ? `Sunset ${tAt(today.set, P.tz)}` : `Sunrise ${tAt(dayAt(P, ymd(P.tz, 1)).rise, P.tz)}`;
      card.setAttribute('aria-label', `Moon and sun in ${P.n}. ${up || nextT}. ${moonLine}`);
      const sunRow = () => row('nw-sunrow', col('nw-tight', s('Sunrise'), mk('b', '', tAt(today.rise, P.tz))), col('nw-tight nw-r', s('Sunset'), mk('b', '', tAt(today.set, P.tz))));
      if (z === 'c') return put(body, v === 'both' ? icon(30) : arc(p, 56), mk('div', 'nw-c2', up ? (today.polar === 'up' ? 'Up' : 'Down') : nextT.replace(/^Sun(rise|set) /, '')));
      if (z === 'p') return put(body, arc(p, 70), col('nw-grow nw-tight', mk('div', 'nw-t', up || nextT), s(up ? P.n : `Day ${long(today.set - today.rise)}`)), v === 'both' && icon(36));
      if (z === 's') return put(body, kick(P.n), up ? mk('div', 'nw-t lg nw-fill', up) : arc(p, 128), v === 'both' ? row('nw-tight', icon(20), s(phaseName(M.age))) : !up && sunRow(), grow(), s(up || `Day ${long(today.set - today.rise)}`));
      put(body, row('nw-fill nw-gap', col('nw-grow', kick(`Sun · ${P.n}`), up ? mk('div', 'nw-t lg', up) : arc(p, v === 'both' ? 150 : 190), !up && sunRow()),
        v === 'both' ? col('nw-ctr nw-tight', icon(64), s(phaseName(M.age)), s(`Full ${days(M.toFull)}`)) : col('nw-tight nw-r', s('Day length'), mk('b', '', up ? '–' : long(today.set - today.rise)), grow(), s('Noon'), mk('b', '', tAt(today.noon, P.tz)))));
    });
  },
  edit(box, w, ctx) {
    put(box, ...placeEdit(w, ctx, 'The sun needs your place. With none set, it uses Weather\'s city, or the main city of your time zone.'));
  },
};
/** The place part of an edit page, shared with Prayer times. */
export function placeEdit(w: Parameters<Face['draw']>[1], ctx: Parameters<Face['draw']>[2], note: string): HTMLElement[] {
  const cur = w.d.place as Place | null, f = field({ maxLength: 40, placeholder: 'A city, such as Dhaka, or 23.7, 90.4' }, 'Place'), err = mk('p', 'nw-s');
  const set = async () => {
    const p = f.value.trim() ? await findPlace(f.value) : null;
    if (f.value.trim() && !p) return (err.textContent = 'That place is not in the list. Try a big city near you, or type latitude, longitude.'), f.focus();
    w.d.place = p;
    ctx.save(w);
    ctx.all().filter((o) => o.type === 'sky' || o.type === 'prayer').forEach((o) => ctx.redraw(o));
    ctx.edit(w);
  };
  onEnter(f, () => void set());
  return [kick('Place'), s(cur ? `Set to ${cur.n}.` : note), f, row('', btn('w-btn2 primary', 'Set place', () => void set()), cur && btn('w-btn2', 'Use automatic', () => ((f.value = ''), void set()))), err];
}
export default face;
