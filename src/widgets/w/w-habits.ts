// Habit dots: a dot a day for each habit, up to four. Click a dot to mark it.
import { arr, b, btn, col, dayKey, dfmt, field, grow, isDay, kick, mk, onEnter, pc, plusDays, put, ring, row, s, sm, str, type Face } from '../kit';

type Habit = { name: string; days: string[] };
const X = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>';
const last = (n: number) => Array.from({ length: n }, (_, i) => plusDays(i - n + 1));
const streak = (x: Habit) => {
  const set = new Set(x.days);
  let n = 0;
  for (let i = 0; i < 400; i++) {
    if (set.has(dayKey(plusDays(-i)))) n++;
    else if (i > 0) break;
  }
  return n;
};
const streakText = (x: Habit) => (streak(x) ? `${streak(x)}-day streak` : 'No streak yet');
const share = (x: Habit) => last(7).filter((d) => x.days.includes(dayKey(d))).length / 7;
const face: Face = {
  clean: (d) => ({
    list: arr(d.list).filter((h) => typeof h.name === 'string' && h.name.trim()).slice(0, 4)
      .map((h) => ({ name: str(h.name, 20), days: (Array.isArray(h.days) ? h.days : []).filter(isDay).slice(-60) })),
  }),
  draw(card, w, ctx) {
    const H = w.d.list as Habit[], today = dayKey(), z = card.dataset.z, v = w.v, doneToday = H.filter((x) => x.days.includes(today)).length;
    if (!H.length) {
      if (z === 'c') return put(card, btn('nw-c2 nw-acc', 'Add', () => ctx.edit(w), 'Add a habit'));
      return put(card, kick('Habits'), s('A dot a day for each habit.'), grow(), btn('w-btn2', 'Add a habit', () => ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus()));
    }
    let n = 0;
    const dayBtn = (x: Habit, d: Date) => {
      const k = dayKey(d), on = x.days.includes(k), i = n++;
      const bt = btn('nw-hd' + (k === today ? ' today' : ''), '', () => {
        x.days = on ? x.days.filter((y) => y !== k) : [...x.days, k].sort().slice(-60);
        ctx.save(w);
        ctx.redraw(w, '.nw-hd', i);
      }, `${x.name}, ${dfmt(d, { weekday: 'long', day: 'numeric', month: 'short' })}`);
      bt.title = dfmt(d, { weekday: 'long', day: 'numeric', month: 'short' });
      bt.setAttribute('aria-pressed', String(on));
      return bt;
    };
    const week = (x: Habit) => mk('div', 'nw-hrow', ...last(7).map((d) => dayBtn(x, d)));
    const month = (x: Habit) => mk('div', 'nw-hgrid', ...last(35).map((d) => dayBtn(x, d)));
    const head = kick(`Habits · ${doneToday}/${H.length} today`);
    if (z === 'c') return put(card, ring(doneToday / H.length, 62, [b(`${doneToday}/${H.length}`)], 9));
    if (v === 'week') {
      if (z === 's') return put(card, head, ...H.slice(0, 3).map((x) => col('nw-tight', s(x.name, 'nw-el'), week(x))));
      if (z === 'm') return put(card, head, ...H.slice(0, 3).map((x) => row('nw-grow', mk('div', 'nw-hn nw-el', x.name), week(x), s(streakText(x), 'nw-grow nw-r'))));
      return put(card, head, ...H.map((x) => col('nw-grow', row('', mk('div', 'nw-t nw-grow nw-el', x.name), s(streakText(x))), week(x))));
    }
    if (v === 'rings') {
      if (z === 's') return put(card, head, mk('div', 'nw-grid2 nw-fill', ...H.map((x) => ring(share(x), 46, [b(x.name[0])], 13))));
      if (z === 'm') return put(card, head, row('nw-fill nw-even', ...H.map((x) => col('nw-ctr nw-cell', ring(share(x), 60, [b(pc(share(x)))], 11), s(x.name, 'nw-el nw-full')))));
      return put(card, head, mk('div', 'nw-grid2 nw-fill', ...H.map((x) => col('nw-ctr nw-tight', ring(share(x), 88, [b(pc(share(x))), sm('this week')], 9), mk('div', 'nw-t', x.name), s(streakText(x))))));
    }
    if (z === 's') return put(card, kick(`${H[0].name} · ${streak(H[0])} days`), month(H[0]));
    if (z === 'm') return put(card, row('nw-fill nw-even nw-top', ...H.slice(0, 2).map((x) => col('', kick(`${x.name} · ${streak(x)} days`), month(x)))));
    put(card, mk('div', 'nw-grid2 nw-fill', ...H.map((x) => col('', kick(x.name), month(x), s(streakText(x))))));
  },
  edit(box, w, ctx) {
    const H = w.d.list as Habit[], again = () => (ctx.redraw(w), ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus());
    const list = mk('ul', 'w-list');
    H.forEach((h, i) => {
      const x = btn('w-x', '', () => {
        H.splice(i, 1);
        ctx.save(w);
        again();
      }, `Delete ${h.name}`);
      x.innerHTML = X;
      list.append(mk('li', 'w-item', mk('span', 'nw-grow', h.name), s(streakText(h)), x));
    });
    put(box, H.length > 0 && list);
    if (H.length >= 4) return put(box, s('4 habits is the limit.'));
    const f = field({ maxLength: 20, placeholder: H.length ? 'Add a habit' : 'Add a habit, such as Read' }, 'Add a habit');
    onEnter(f, () => {
      if (!f.value.trim()) return;
      H.push({ name: f.value.trim(), days: [] });
      ctx.save(w);
      again();
    });
    put(box, f);
  },
};
export default face;


