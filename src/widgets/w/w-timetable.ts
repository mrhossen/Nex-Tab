// Timetable: weekly classes or meetings, each on a day of the week with a start and end time, an optional place
// and an optional join link. Shows what is on now and what is next, today's list or the whole week. Nothing goes
// online: a join link is only opened when pressed.
import './w-timetable.css';
import { ampm, arr, btn, col, field, fmtT, grow, kick, mk, onEnter, put, row, s, str, WEEK0, X, type Face } from '../kit';

/** Day (0 is Sunday), start and end in minutes after midnight, title, place and join link. */
type Item = { d: number; s: number; e: number; t: string; r: string; u: string };
type D = { items: Item[] };
const MAX = 40;
const DAY = (d: number, form: 'short' | 'long' = 'short') => new Date(2026, 1, 1 + d).toLocaleDateString(undefined, { weekday: form }); // 1 Feb 2026 is a Sunday
const tm = (m: number) => `${fmtT(Math.floor(m / 60) % 24, m % 60)}${ampm(Math.floor(m / 60) % 24) && ' ' + ampm(Math.floor(m / 60) % 24)}`;
const span = (it: Item) => `${tm(it.s)} to ${tm(it.e)}`;
const mins = (v: string) => (/^\d\d:\d\d$/.test(v) ? +v.slice(0, 2) * 60 + +v.slice(3) : -1);
const byTime = (a: Item, b: Item) => a.d - b.d || a.s - b.s;
const ok = (u: string) => /^https:\/\/[^/\s]+/i.test(u);
/** The week in the order the browser's language uses. */
const week = () => Array.from({ length: 7 }, (_, i) => (WEEK0 + i) % 7);
const until = (m: number) => (m < 60 ? `in ${m} min` : `in ${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);

/** What is on now, and what comes next (looking up to a week ahead). */
function state(items: Item[]) {
  const now = new Date(), day = now.getDay(), m = now.getHours() * 60 + now.getMinutes();
  const today = items.filter((i) => i.d === day).sort(byTime);
  const cur = today.find((i) => i.s <= m && m < i.e) ?? null;
  let next: Item | null = today.find((i) => i.s > m) ?? null, ahead = 0;
  for (let k = 1; !next && k <= 7 && items.length; k++) {
    next = items.filter((i) => i.d === (day + k) % 7).sort(byTime)[0] ?? null;
    ahead = k;
  }
  return { day, m, today, cur, next, ahead };
}
const join = (it: Item, cls = 'w-btn2 primary') => {
  const a = mk('a', cls + ' tt-join', 'Join');
  a.href = it.u;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.setAttribute('aria-label', `Join ${it.t}`);
  return a;
};
const line = (it: Item, now: boolean) => mk('div', 'tt-row' + (now ? ' now' : ''), mk('span', 'tt-time', tm(it.s)), mk('span', 'nw-el nw-grow', it.t), !!it.r && mk('small', 'nw-el tt-place', it.r), !!it.u && now && join(it, 'w-link'));

const face: Face = {
  clean: (raw) => ({
    items: arr(raw.items).map((i) => ({ d: Number(i.d), s: Number(i.s), e: Number(i.e), t: str(i.t, 40).trim(), r: str(i.r, 24).trim(), u: str(i.u, 300).trim() }))
      .filter((i) => Number.isInteger(i.d) && i.d >= 0 && i.d < 7 && Number.isInteger(i.s) && Number.isInteger(i.e) && i.s >= 0 && i.e > i.s && i.e <= 1440 && i.t)
      .map((i) => (ok(i.u) ? i : { ...i, u: '' })).sort(byTime).slice(0, MAX),
  }),
  tick: 'min',
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, v = w.v, st = state(d.items);
    const edit = (text: string) => btn('w-btn2', text, () => ctx.edit(w)?.querySelector<HTMLElement>('.tt-title')?.focus());
    if (!d.items.length) return put(card, kick('Timetable'), z !== 'p' && s('Add your classes or meetings for each day of the week.'), grow(), edit('Add a class'));
    const { cur, next } = st, it = cur ?? next;
    const when = (x: Item) => (x === cur ? `Until ${tm(x.e)}` : st.ahead ? `${st.ahead === 1 ? 'Tomorrow' : DAY(x.d, 'long')}, ${tm(x.s)}` : `${tm(x.s)}, ${until(x.s - st.m)}`);
    const big = (x: Item, cls = 'lg') => col('nw-tight', kick(x === cur ? 'Now' : 'Next'), mk('div', 'nw-t nw-el ' + cls, x.t), s(when(x) + (x.r ? ' · ' + x.r : ''), 'nw-el'));
    const list = (k: number, cls = 'nw-col nw-tight nw-grow') => st.today.length ? mk('div', cls, ...st.today.slice(0, k).map((x) => line(x, x === cur))) : s('Nothing today.', 'nw-grow');
    const days = (k: number) => mk('div', 'tt-week nw-grow', ...week().map((dd) => col('tt-day' + (dd === st.day ? ' today' : ''), mk('div', 'tt-dname', DAY(dd)),
      ...d.items.filter((x) => x.d === dd).slice(0, k).map((x) => mk('div', 'tt-chip' + (x === cur ? ' now' : ''), mk('b', '', tm(x.s)), mk('span', 'nw-el', x.t))))));
    if (z === 'p') return put(card, row('nw-fill nw-gap', col('nw-grow nw-tight', kick(it === cur ? 'Now' : 'Next'), mk('div', 'nw-t nw-el', `${it!.t} · ${when(it!)}`)), !!it!.u && it === cur && join(it!)));
    if (z === 's') {
      if (v === 'next') return put(card, big(it!), grow(), it!.u && (it === cur || !st.ahead) ? join(it!) : cur && next && !st.ahead ? s(`Then ${next.t}, ${tm(next.s)}`, 'nw-el') : '');
      return put(card, kick(DAY(st.day, 'long')), list(4));
    }
    if (z === 'm') {
      if (v === 'next') return put(card, row('nw-fill nw-gap nw-top', cur ? col('nw-grow', big(cur), grow(), !!cur.u && join(cur)) : col('nw-grow', kick('Now'), s('Nothing on right now.')),
        next ? col('nw-grow', big(next), grow(), !!next.u && !cur && !st.ahead && join(next, 'w-btn2')) : col('nw-grow', kick('Next'), s('Nothing else this week.'))));
      if (v === 'week') return put(card, days(2));
      return put(card, kick(DAY(st.day, 'long')), list(6, 'nw-two nw-grow'));
    }
    if (v === 'week' || z === 'x') return put(card, days(z === 'x' ? 6 : 4), row('', grow(), edit('Edit')));
    put(card, v === 'next' && it ? row('nw-gap', col('nw-grow', big(it, 'xl')), !!it.u && (it === cur || !st.ahead) && join(it)) : kick(DAY(st.day, 'long')), list(v === 'next' ? 5 : 8), row('', grow(), edit('Edit')));
  },
  edit(box, w, ctx) {
    const d = w.d as D, again = (sel: string) => (ctx.redraw(w), ctx.edit(w)?.querySelector<HTMLElement>(sel)?.focus());
    const list = mk('ul', 'w-list');
    d.items.forEach((it, i) => {
      const x = btn('w-x', '', () => {
        d.items.splice(i, 1);
        ctx.save(w);
        again('.tt-title');
      }, `Delete ${it.t} on ${DAY(it.d, 'long')}`);
      x.innerHTML = X;
      list.append(mk('li', 'w-item', mk('span', 'nw-grow', mk('b', '', `${DAY(it.d)} ${span(it)} `), it.t + (it.r ? ` · ${it.r}` : '')), x));
    });
    const day = mk('select', 'w-field');
    day.setAttribute('aria-label', 'Day of the week');
    day.append(...week().map((dd) => Object.assign(mk('option', '', DAY(dd, 'long')), { value: String(dd) })),
      Object.assign(mk('option', '', 'Every weekday'), { value: 'wk' }), Object.assign(mk('option', '', 'Every day'), { value: 'all' }));
    day.value = String(new Date().getDay());
    const from = field({ type: 'time', value: '09:00' }, 'Starts'), to = field({ type: 'time', value: '10:00' }, 'Ends');
    const title = field({ maxLength: 40, placeholder: 'Class or meeting, such as Maths', className: 'w-field tt-title' }, 'Title');
    const place = field({ maxLength: 24, placeholder: 'Room or place (optional)' }, 'Place');
    const link = field({ placeholder: 'Join link, https:// (optional)', spellcheck: false }, 'Join link');
    const err = mk('p', 'nw-s');
    err.setAttribute('role', 'status');
    const add = () => {
      const s0 = mins(from.value), e0 = mins(to.value), u = link.value.trim();
      const msg = !title.value.trim() ? 'Give it a title.' : s0 < 0 || e0 <= s0 ? 'The end time must come after the start.' : u && !ok(u) ? 'A join link starts with https://.' : '';
      const ds = day.value === 'wk' ? [1, 2, 3, 4, 5] : day.value === 'all' ? [0, 1, 2, 3, 4, 5, 6] : [+day.value];
      if (!msg && d.items.length + ds.length > MAX) return (err.textContent = `${MAX} is the limit.`);
      if (msg) return (err.textContent = msg);
      for (const dd of ds) d.items.push({ d: dd, s: s0, e: e0, t: title.value.trim(), r: place.value.trim(), u });
      d.items.sort(byTime);
      ctx.save(w);
      again('.tt-title');
    };
    [title, place, link].forEach((f) => onEnter(f, add));
    put(box, d.items.length > 0 && list, title, row('tt-when', day, from, to), place, link, row('', btn('w-btn2 primary', 'Add', add), err));
  },
};
export default face;
