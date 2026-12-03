// Countdown: days until, or since, a date you pick.
import { b, bar, big, btn, col, daysTo, dayKey, dfmt, field, grow, isDay, kick, mk, onEnter, parseDay, pc, put, ring, row, s, sm, str, type Face } from '../kit';

type D = { title: string; date: string; from: string };
const face: Face = {
  clean: (d) => ({ title: str(d.title, 30), date: isDay(d.date) ? d.date : '', from: isDay(d.from) ? d.from : '' }),
  tick: 'min',
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, v = w.v;
    if (!d.date) {
      if (z === 'c') return put(card, btn('nw-c2 nw-acc', 'Set', () => ctx.edit(w), 'Pick a date'));
      return put(card, kick('Countdown'), z !== 'p' && grow(), btn('w-btn2', 'Pick a date', () => ctx.edit(w)));
    }
    const n = daysTo(d.date), a = Math.abs(n), unit = a === 1 ? 'day' : 'days', title = d.title || 'the day';
    const span = d.from ? Math.max(1, daysTo(d.date) - daysTo(d.from)) : Math.max(30, a), p = n <= 0 ? 1 : 1 - n / span;
    const date = dfmt(parseDay(d.date), { day: 'numeric', month: 'short', year: 'numeric' });
    const togo = n === 0 ? 'today' : n > 0 ? `${unit} to go` : `${unit} since`;
    card.setAttribute('aria-label', n === 0 ? `${title} is today` : `${a} ${unit} ${n > 0 ? 'until' : 'since'} ${title}, ${date}`);
    const rg = (size: number) => ring(p, size, [b(String(a)), sm(unit)], 9);
    const split = () => row('', ...([[Math.floor(a / 7), 'weeks'], [a % 7, 'days']] as const).map(([k, u]) => mk('div', 'nw-box', b(String(k)), sm(u))));
    if (z === 'c') return put(card, rg(62));
    if (z === 'p') return put(card, col('nw-tight', mk('div', 'nw-t nw-el', title), s(date)), bar(p), mk('div', 'nw-pnum', b(String(a)), ' ' + unit));
    if (z === 's') {
      if (v === 'ring') return card.classList.add('nw-center'), put(card, rg(98), kick(title));
      return put(card, kick(title), v === 'split' ? split() : big(String(a), 'xl'), v !== 'split' && s(togo), grow(), s(date));
    }
    put(card, row('nw-fill nw-gap', v === 'ring' ? rg(108) : v === 'split' ? mk('div', 'nw-splitcol', split()) : col('nw-ctr nw-hero', big(String(a), 'xl'), s(togo)),
      col('nw-grow', kick(title), mk('div', 'nw-t', date), bar(p), s(n > 0 ? `${pc(p)} of the wait is over` : n === 0 ? 'It is today' : 'It has passed'))));
  },
  edit(box, w, ctx) {
    const d = w.d as D;
    const title = field({ maxLength: 30, placeholder: 'What is it? Such as Launch', value: d.title }, 'Event name');
    const date = field({ type: 'date', value: d.date }, 'Date');
    const err = mk('p', 'nw-s');
    const save = () => {
      if (!isDay(date.value)) {
        err.textContent = 'Pick a date.';
        return date.focus();
      }
      if (date.value !== d.date) d.from = dayKey();
      d.title = title.value.trim() || 'the day';
      d.date = date.value;
      ctx.save(w);
      ctx.redraw(w);
      ctx.close(w);
    };
    onEnter(title, save);
    onEnter(date, save);
    put(box, title, date, row('', btn('w-btn2 primary', 'Save', save), err));
  },
};
export default face;
