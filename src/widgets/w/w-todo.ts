// To-do list: tasks you tick off, as a list, a ring or a count. Up to 4 lists of 10 tasks, each task with an
// optional due date. Lists and dates are set on the card's edit page; tasks can be added right on the Large card.
// Every task keeps its list number (l), so cards saved before lists existed read as one list.
import { arr, b, bar, big, btn, check, col, daysTo, dfmt, field, grow, isDay, kick, mk, onEnter, parseDay, put, ring, row, s, sm, str, type Ctx, X, type Face, type Widget } from '../kit';

type Todo = { t: string; done: boolean; due?: string; l?: number };
type D = { items: Todo[]; lists: string[]; cur: number };
const MAX = 10, LISTS = 4;
/** The tasks of the list on screen. */
const mine = (d: D) => d.items.filter((i) => (i.l ?? 0) === d.cur);
/** A due date in words: Today, Tomorrow, Fri, 2 days late. */
function when(due: string): HTMLElement {
  const n = daysTo(due);
  return mk('small', 'nw-due' + (n < 0 ? ' late' : n === 0 ? ' now' : ''),
    n < 0 ? (n === -1 ? 'Yesterday' : `${-n} days late`) : n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n < 7 ? dfmt(parseDay(due), { weekday: 'short' }) : dfmt(parseDay(due), { day: 'numeric', month: 'short' }));
}
function adder(w: Widget, ctx: Ctx, after: () => void): HTMLInputElement {
  const d = w.d as D, full = mine(d).length >= MAX;
  const f = field({ maxLength: 80, placeholder: full ? '10 tasks is the limit' : mine(d).length ? 'Add a task' : 'Add your first task', disabled: full }, 'Add a task');
  onEnter(f, () => {
    if (!f.value.trim()) return;
    d.items.push({ t: f.value.trim(), done: false, ...(d.cur ? { l: d.cur } : {}) });
    ctx.save(w);
    after();
  });
  return f;
}
const face: Face = {
  clean: (raw) => {
    const lists = (Array.isArray(raw.lists) ? raw.lists : []).filter((n): n is string => typeof n === 'string').slice(0, LISTS).map((n) => n.trim().slice(0, 20) || 'List');
    if (!lists.length) lists.push('To-do');
    const count = lists.map(() => 0), items: Todo[] = [];
    for (const i of arr(raw.items)) {
      const l = Number.isInteger(i.l) && (i.l as number) > 0 && (i.l as number) < lists.length ? (i.l as number) : 0;
      if (typeof i.t !== 'string' || !i.t.trim() || count[l]++ >= MAX) continue;
      items.push({ t: str(i.t, 80), done: i.done === true, ...(isDay(i.due) ? { due: i.due } : {}), ...(l ? { l } : {}) });
    }
    const cur = Number.isInteger(raw.cur) && (raw.cur as number) > 0 && (raw.cur as number) < lists.length ? (raw.cur as number) : 0;
    return { items, lists, cur };
  },
  draw(card, w, ctx) {
    const d = w.d as D, items = mine(d), n = items.length, left = items.filter((i) => !i.done).length, done = n - left, z = card.dataset.z, v = w.v;
    const nextUp = (items.find((i) => !i.done) ?? { t: n ? 'Nothing left' : 'No tasks yet' }).t;
    const rowOf = (it: Todo) => mk('label', 'nw-task' + (it.done ? ' done' : ''), check(it.done, (on) => {
      it.done = on;
      ctx.save(w);
      ctx.redraw(w);
    }), mk('span', 'nw-el nw-grow', it.t), !!it.due && !it.done && when(it.due));
    const rows = (k: number, cls = 'nw-col nw-tight nw-grow') => mk('div', cls, ...items.slice(0, k).map(rowOf));
    const name = d.lists[d.cur], text = !n ? name : left ? `${name} · ${left} left` : `${name} · all done`;
    // With more than one list, the title moves to the next list.
    const head = d.lists.length > 1 ? btn('nw-k nw-klist', text + ' ›', () => {
      d.cur = (d.cur + 1) % d.lists.length;
      ctx.save(w);
      ctx.redraw(w, '.nw-klist');
    }, `${text}. Show the next list`) : kick(text);
    const rg = (size: number) => ring(n ? done / n : 0, size, [b(`${done}/${n}`), size > 70 && sm('done')]);
    const count = (cls: string) => col('', big(String(left), cls), s(left === 1 ? 'task left' : 'tasks left'));
    const add = () => btn('w-link', n ? 'Edit tasks' : 'Add tasks', () => ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus());
    if (z === 'c') return put(card, ring(n ? done / n : 0, 62, [b(String(left))], 9));
    if (z === 's') {
      if (!n) return put(card, head, s('Nothing to do yet.'), grow(), add());
      if (v === 'list') return put(card, head, rows(4));
      if (v === 'ring') return card.classList.add('nw-center'), put(card, rg(92), s(nextUp, 'nw-el nw-full'));
      return put(card, head, count('xl'), grow(), s('Next: ' + nextUp, 'nw-clamp2'));
    }
    if (z === 'm') {
      if (v === 'list') return put(card, head, n ? rows(6, 'nw-two nw-grow') : grow(), add());
      return put(card, row('nw-fill nw-gap', v === 'ring' ? rg(104) : mk('div', 'nw-hero', count('xl')), col('nw-grow', head, rows(3, 'nw-col nw-tight'), add())));
    }
    put(card, v === 'list' ? head : row('nw-gap', v === 'ring' ? rg(76) : big(String(left), 'xl'), col('nw-grow', head, bar(n ? done / n : 0), s(`${done} of ${n} done`))),
      rows(v === 'list' ? 8 : 6), adder(w, ctx, () => ctx.redraw(w, '.w-field')), done > 0 && clear(w, ctx, () => ctx.redraw(w, '.w-field')));
  },
  edit(box, w, ctx) {
    const d = w.d as D, again = (sel: string, i = 0) => (ctx.redraw(w), ctx.edit(w)?.querySelectorAll<HTMLElement>(sel)[i]?.focus());
    // Lists: one tab each, and + for another.
    const tabs = mk('div', 'nw-chips');
    d.lists.forEach((n, i) => {
      const t = btn('nw-pchip', n, () => ((d.cur = i), ctx.save(w), again('.nw-pchip', i)));
      t.setAttribute('aria-pressed', String(i === d.cur));
      tabs.append(t);
    });
    if (d.lists.length < LISTS) tabs.append(btn('nw-pchip', '+', () => {
      d.lists.push('List ' + (d.lists.length + 1));
      d.cur = d.lists.length - 1;
      ctx.save(w);
      again('.td-name');
    }, 'Add a list'));
    const nm = field({ maxLength: 20, value: d.lists[d.cur], className: 'w-field td-name' }, 'List name');
    nm.addEventListener('input', () => {
      d.lists[d.cur] = nm.value.trim().slice(0, 20) || 'List';
      ctx.save(w, true);
      ctx.redraw(w);
    });
    const list = mk('ul', 'w-list');
    mine(d).forEach((it, i) => {
      const x = btn('w-x', '', () => {
        d.items.splice(d.items.indexOf(it), 1);
        ctx.save(w);
        again('.td-add');
      }, `Delete ${it.t}`);
      x.innerHTML = X;
      const due = field({ type: 'date', value: it.due ?? '', className: 'w-date' }, `Due date for ${it.t}`);
      due.addEventListener('change', () => {
        if (isDay(due.value)) it.due = due.value;
        else delete it.due;
        ctx.save(w);
        ctx.redraw(w);
      });
      list.append(mk('li', 'w-item' + (it.done ? ' done' : ''), mk('label', '', check(it.done, (on) => {
        it.done = on;
        ctx.save(w);
        again('.w-item input', i * 2);
      }), mk('span', '', it.t)), due, x));
    });
    const f = adder(w, ctx, () => again('.td-add'));
    f.classList.add('td-add');
    const drop = d.lists.length > 1 && btn('w-link danger', 'Delete this list', () => {
      const at = d.cur;
      d.items = d.items.filter((i) => (i.l ?? 0) !== at).map((i) => ((i.l ?? 0) > at ? { ...i, l: i.l! - 1 } : i)).map((i) => (i.l ? i : (delete i.l, i)));
      d.lists.splice(at, 1);
      d.cur = 0;
      ctx.save(w);
      again('.nw-pchip');
    });
    put(box, tabs, nm, mine(d).length > 0 && list, f, mine(d).some((i) => i.done) && clear(w, ctx, () => again('.td-add')), drop);
  },
};
function clear(w: Widget, ctx: Ctx, after: () => void): HTMLElement {
  const d = w.d as D;
  return btn('w-link', `Clear ${mine(d).filter((i) => i.done).length} done`, () => {
    d.items = d.items.filter((i) => !i.done || (i.l ?? 0) !== d.cur);
    ctx.save(w);
    after();
  });
}
export default face;
