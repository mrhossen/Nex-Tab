// Calendar: today, this week or the month. Days with a birthday, an event or a countdown get a dot.
import { dfmt, grow, kick, mk, monthGrid, plusDays, put, row, col, s, weekNo, weekStrip, type Face, type Ctx } from '../kit';
import { evDays, more, takeEv, upcoming, whenIn, type Next } from './ev';

const marks = (ctx: Ctx) => {
  const d = evDays();
  ctx.all().forEach((w) => w.type === 'countdown' && w.d.date && d.add(w.d.date as string));
  return d;
};
const face: Face = {
  clean: () => ({}),
  take: takeEv,
  tick: 'min',
  draw(card, w, ctx) {
    const now = new Date(), y = now.getFullYear(), mth = now.getMonth(), wd = dfmt(now, { weekday: 'long' }), mon = dfmt(now, { month: 'long' }), z = card.dataset.z, v = w.v;
    const E = upcoming(), dots = marks(ctx), soon = E[0] ? `${E[0].ev.n} ${whenIn(E[0].in).toLowerCase()}` : '';
    const evRow = (x: Next, chip: boolean) => mk('div', 'nw-ev', chip && mk('span', 'nw-chip', mk('b', '', String(x.at.getDate())), dfmt(x.at, { month: 'short' })),
      mk('span', 'nw-ev-n', mk('span', 'nw-el', x.ev.n), chip && mk('small', 'nw-el', more(x))), mk('span', 'nw-ev-d', x.in < 2 ? whenIn(x.in) : `${x.in} d`));
    const evList = (n: number, chip = false, from = 0) => col('', ...(E.length ? E.slice(from, from + n).map((x) => evRow(x, chip)) : from ? [] : [s('Nothing coming up.')]));
    const head = () => row('', mk('div', 'nw-big xl', String(now.getDate())), col('nw-tight', kick(wd), mk('div', 'nw-t', `${mon} ${y}`)));
    const grid = (cls: string, yy = y, mm = mth) => monthGrid(yy, mm, cls, dots);
    card.setAttribute('aria-label', `Calendar, ${dfmt(now, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}`);
    if (z === 'c') return put(card, mk('div', 'nw-c2 nw-acc', dfmt(now, { weekday: 'short' })), mk('div', 'nw-c1 big', String(now.getDate())));
    if (z === 's') {
      if (v === 'date') return put(card, kick(wd), mk('div', 'nw-big xl', String(now.getDate())), s(`${mon} ${y}`), grow(), s(soon, 'nw-el'));
      if (v === 'month') return put(card, kick(mon), grid('xs'));
      return put(card, kick(`Week ${weekNo(now)}`), weekStrip(dots), grow(), s(soon, 'nw-clamp2'));
    }
    if (z === 'm') {
      if (v === 'date') return put(card, row('nw-fill nw-gap', col('nw-datecol', kick(wd), mk('div', 'nw-big xl', String(now.getDate())), s(`${mon} ${y}`)), grid('sm')));
      if (v === 'month') return put(card, row('nw-fill nw-gap nw-top', col('nw-calcol', grid('sm')), col('nw-grow', kick(`${mon} ${y}`), evList(3))));
      return put(card, kick(`${mon} · week ${weekNo(now)}`), weekStrip(dots), grow(), evList(2));
    }
    if (z === 'l') {
      if (v === 'date') return put(card, head(), grow(), grid('lg'));
      if (v === 'month') return put(card, kick(`${mon} ${y}`), grid('md'), grow(), evList(2, true));
      return put(card, kick(`${mon} · week ${weekNo(now)}`), weekStrip(dots), grow(), kick('Coming up'), evList(5, true));
    }
    const side = (n: number) => col('nw-grow', kick('Coming up'), evList(n, true));
    if (v === 'date') return put(card, row('nw-fill nw-wide nw-top', col('nw-half', head(), grid('lg')), side(6)));
    if (v === 'month') return put(card, row('nw-fill nw-wide nw-top', ...[0, 1].map((i) => {
      const d = new Date(y, mth + i, 1);
      return col('nw-third', kick(dfmt(d, { month: 'long', year: 'numeric' })), grid('lg', d.getFullYear(), d.getMonth()));
    }), side(6)));
    put(card, kick(`${mon} · weeks ${weekNo(now)} and ${weekNo(plusDays(7))}`), weekStrip(dots, 2), grow(), kick('Coming up'), row('nw-wide nw-top', mk('div', 'nw-grow', evList(3, true)), mk('div', 'nw-grow', evList(3, true, 3))));
  },
};
export default face;
