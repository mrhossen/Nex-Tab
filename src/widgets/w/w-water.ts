// Water and breaks. Water counts glasses toward a daily goal and starts again at midnight. Breaks counts down to
// the next break and glows gently when one is due. Both show only on the page: no notification, no background timer.
import './more.css';
import { b, btn, clamp, col, dayKey, grow, kick, mk, put, ring, row, s, sm, type Face } from '../kit';
import { seg } from '../widgets';

type D = { goal: number; n: number; day: string; every: number; next: number | null };
const num = (v: unknown, lo: number, hi: number, def: number) => (typeof v === 'number' && Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : def);
const GLASS = '<svg width="14" height="18" viewBox="0 0 14 18" aria-hidden="true"><path d="M1.5 1.5h11l-1.4 14.2a1.4 1.4 0 0 1-1.4 1.3H4.3a1.4 1.4 0 0 1-1.4-1.3z" fill="none" stroke="currentColor" stroke-width="1.3"/><path class="w" d="M2.6 6.5h8.8l-1 9.3H3.6z"/></svg>';
const face: Face = {
  tick: 'min',
  clean: (d) => ({ goal: num(d.goal, 1, 20, 8), n: num(d.n, 0, 40, 0), day: typeof d.day === 'string' ? d.day.slice(0, 10) : '', every: num(d.every, 15, 120, 45), next: typeof d.next === 'number' && Number.isFinite(d.next) ? d.next : null }),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, save = (sel?: string) => (ctx.save(w), ctx.redraw(w, sel));
    if (w.v === 'breaks') {
      const left = d.next === null ? d.every : Math.ceil((d.next - Date.now()) / 6e4), due = d.next !== null && left <= 0;
      card.toggleAttribute('data-due', due);
      const go = btn('w-btn2 primary', d.next === null ? 'Start' : due ? 'Took a break' : 'Reset', () => ((d.next = Date.now() + d.every * 6e4), save('.w-btn2.primary')));
      const p = d.next === null ? 0 : clamp(1 - left / d.every, 0, 1), say = d.next === null ? `Every ${d.every} min` : due ? 'Time for a break' : `${left} min to go`;
      card.setAttribute('aria-label', `Breaks, ${say}`);
      if (z === 'c') return put(card, ring(p, 62, [b(due ? '!' : d.next === null ? String(d.every) : String(left)), sm(due ? 'break' : 'min')], 9));
      const msg = mk('p', 'nw-s', due ? 'Stand up, look away from the screen and stretch.' : 'A short break every so often keeps your eyes and back happy.');
      msg.setAttribute('aria-live', 'polite');
      if (z === 's') return put(card, kick('Next break'), mk('div', 'nw-big md', due ? 'Now' : `${left} min`), s(d.next === null ? `Every ${d.every} minutes` : ''), grow(), go);
      return put(card, row('nw-fill nw-gap', ring(p, 104, [b(due ? 'Now' : String(left)), sm(due ? 'break' : 'min')], 8), col('nw-grow', kick('Breaks'), msg, grow(), go)));
    }
    if (d.day !== dayKey()) Object.assign(d, { n: 0, day: dayKey() });
    const add = (by: number) => () => {
      d.n = clamp(d.n + by, 0, 40);
      d.day = dayKey();
      save(by > 0 ? '.nw-plus' : '.nw-minus');
    };
    const plus = btn('w-btn2 primary nw-plus', '+ Glass', add(1), 'Add a glass of water'), minus = btn('w-btn2 nw-minus', '−', add(-1), 'Take one off');
    const p = d.n / d.goal, line = `${d.n} of ${d.goal} glasses`;
    card.setAttribute('aria-label', `Water, ${line}`);
    if (z === 'c') {
      const c = btn('nw-cbtn', '', add(1), `Water, ${line}. Add a glass`);
      c.append(ring(p, 62, [b(String(d.n)), sm(`of ${d.goal}`)], 9));
      return put(card, c);
    }
    const glasses = mk('div', 'nw-glasses');
    for (let i = 0; i < Math.max(d.goal, d.n); i++) {
      const g = mk('span', i < d.n ? 'on' : '');
      g.innerHTML = GLASS;
      glasses.append(g);
    }
    if (z === 's') return put(card, kick('Water'), row('nw-tight', mk('div', 'nw-big md', String(d.n)), s(`of ${d.goal}`)), glasses, grow(), row('', plus, minus));
    put(card, row('nw-fill nw-gap', ring(p, 104, [b(String(d.n)), sm(`of ${d.goal}`)], 8), col('nw-grow', kick('Water today'), glasses, s(d.n >= d.goal ? 'Goal reached. Well done.' : `${d.goal - d.n} more to go`), grow(), row('', plus, minus))));
  },
  edit(box, w, ctx) {
    const d = w.d as D, set = (k: 'goal' | 'every', v: string) => {
      d[k] = +v;
      if (k === 'every' && d.next !== null) d.next = Date.now() + d.every * 6e4;
      ctx.save(w);
      ctx.redraw(w);
    };
    put(box, kick('Glasses a day'), seg('nww-g', 'Glasses a day', ['6', '8', '10', '12'].map((n) => [n, n]), String(d.goal), (v) => set('goal', v)),
      kick('A break every'), seg('nww-e', 'A break every', ['25', '45', '60', '90'].map((n) => [n, n + ' min']), String(d.every), (v) => set('every', v)),
      mk('p', 'nw-s', 'Pick Water or Breaks under Design. Both show only on this page, so nothing reminds you when no tab is open.'));
  },
};
export default face;
