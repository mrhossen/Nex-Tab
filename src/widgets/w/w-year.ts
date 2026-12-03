// Year progress: how much of the year has passed. The bigger sizes add the day, the week and the month.
import { b, bar, col, dayOfYear, grow, kick, mk, pc, progress, put, ring, row, s, sm, weekNo, big, type Face } from '../kit';

const face: Face = {
  clean: () => ({}),
  tick: 'min',
  draw(card, w) {
    const P = progress(), yp = P.rows[3][1], yr = String(P.y), now = new Date(), z = card.dataset.z, v = w.v;
    const leftText = `${P.left} ${P.left === 1 ? 'day' : 'days'} left`;
    const line = ([n, p]: [string, number]) => row('nw-grow', s(n, 'nw-lab'), bar(p), s(pc(p), 'nw-pct'));
    const small = ([n, p]: [string, number], size: number) => col('nw-ctr', ring(p, size, [b(pc(p))], 11), s(n));
    const dots = (n: number, on: number, cls: string) => mk('div', 'nw-dots ' + cls, ...Array.from({ length: n }, (_, i) => mk('span', i < on ? 'on' : i === on ? 'now' : '')));
    card.setAttribute('aria-label', `${pc(yp, 1)} of ${yr} has passed. ${leftText}.`);
    if (z === 'c') return put(card, ring(yp, 62, [b(pc(yp))], 9));
    if (z === 'p') return put(card, col('nw-tight', mk('div', 'nw-t', yr), s(leftText)), bar(yp), mk('div', 'nw-ptime', pc(yp)));
    if (v === 'bar') {
      if (z === 's') return put(card, kick(yr), big(pc(yp, 1), 'md'), bar(yp), grow(), s(leftText));
      if (z === 'm') return put(card, ...P.rows.map(line));
      return put(card, kick(yr), big(pc(yp, 1), 'xxl'), bar(yp), s(leftText), grow(), ...P.rows.slice(0, 3).map(line));
    }
    if (v === 'ring') {
      card.classList.add('nw-center');
      if (z === 's') return put(card, ring(yp, 104, [b(pc(yp)), sm(yr)]));
      if (z === 'm') return card.classList.remove('nw-center'), put(card, row('nw-fill nw-even', ...P.rows.map((r) => small(r, 60))));
      return put(card, ring(yp, 168, [b(pc(yp, 1)), sm(`of ${yr}`)], 8), row('nw-even nw-full', ...P.rows.slice(0, 3).map((r) => small(r, 56))));
    }
    if (z === 's') return put(card, kick(`${yr} · ${pc(yp)}`), dots(12, now.getMonth(), 'mo'));
    if (z === 'm') return put(card, kick(`${yr} · week ${weekNo(now)} of 52`), dots(52, Math.min(51, weekNo(now) - 1), 'wk'), grow(), s(leftText));
    put(card, kick(`${yr} · day ${dayOfYear(now)} of ${P.days}`), dots(P.days, dayOfYear(now) - 1, 'dy'));
  },
};
export default face;
