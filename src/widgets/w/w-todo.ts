// To-do list: tasks you tick off, as a list, a ring or a count. Add and delete them on the card's edit page,
// or right on the Large card.
import { arr, b, bar, big, btn, check, col, field, grow, kick, mk, onEnter, put, ring, row, s, sm, str, type Ctx, type Face, type Widget } from '../kit';

type Todo = { t: string; done: boolean };
const X = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>';
function adder(w: Widget, ctx: Ctx, after: () => void): HTMLInputElement {
  const items = w.d.items as Todo[], full = items.length >= 10;
  const f = field({ maxLength: 80, placeholder: full ? '10 tasks is the limit' : items.length ? 'Add a task' : 'Add your first task', disabled: full }, 'Add a task');
  onEnter(f, () => {
    if (!f.value.trim()) return;
    items.push({ t: f.value.trim(), done: false });
    ctx.save(w);
    after();
  });
  return f;
}
const face: Face = {
  clean: (d) => ({ items: arr(d.items).filter((i) => typeof i.t === 'string' && i.t.trim()).slice(0, 10).map((i) => ({ t: str(i.t, 80), done: i.done === true })) }),
  draw(card, w, ctx) {
    const items = w.d.items as Todo[], n = items.length, left = items.filter((i) => !i.done).length, done = n - left, z = card.dataset.z, v = w.v;
    const nextUp = (items.find((i) => !i.done) ?? { t: n ? 'Nothing left' : 'No tasks yet' }).t;
    const rowOf = (it: Todo) => mk('label', 'nw-task' + (it.done ? ' done' : ''), check(it.done, (on) => {
      it.done = on;
      ctx.save(w);
      ctx.redraw(w);
    }), mk('span', 'nw-el', it.t));
    const rows = (k: number, cls = 'nw-col nw-tight nw-grow') => mk('div', cls, ...items.slice(0, k).map(rowOf));
    const head = kick(!n ? 'To-do' : left ? `To-do · ${left} left` : 'To-do · all done');
    const rg = (size: number) => ring(n ? done / n : 0, size, [b(`${done}/${n}`), size > 70 && sm('done')]);
    const count = (cls: string) => col('', big(String(left), cls), s(left === 1 ? 'task left' : 'tasks left'));
    const add = () => btn('w-link', n ? 'Edit tasks' : 'Add tasks', () => ctx.edit(w)?.querySelector<HTMLElement>('.w-field')?.focus());
    if (z === 'c') return put(card, ring(n ? done / n : 0, 62, [b(String(left))], 9));
    if (z === 's') {
      if (!n) return put(card, head, s('Nothing to do yet.'), grow(), add());
      if (v === 'list') return put(card, head, rows(4));
      if (v === 'ring') return card.classList.add('nw-center'), put(card, rg(92), s(nextUp, 'nw-el nw-full'));
      return put(card, kick('To-do'), count('xl'), grow(), s('Next: ' + nextUp, 'nw-clamp2'));
    }
    if (z === 'm') {
      if (v === 'list') return put(card, head, n ? rows(6, 'nw-two nw-grow') : grow(), add());
      return put(card, row('nw-fill nw-gap', v === 'ring' ? rg(104) : mk('div', 'nw-hero', count('xl')), col('nw-grow', head, rows(3, 'nw-col nw-tight'), add())));
    }
    put(card, v === 'list' ? head : row('nw-gap', v === 'ring' ? rg(76) : big(String(left), 'xl'), col('nw-grow', head, bar(n ? done / n : 0), s(`${done} of ${n} done`))),
      rows(v === 'list' ? 8 : 6), adder(w, ctx, () => ctx.redraw(w, '.w-field')), done > 0 && clear(w, ctx, () => ctx.redraw(w, '.w-field')));
  },
  edit(box, w, ctx) {
    const items = w.d.items as Todo[], again = (sel: string, i = 0) => ctx.edit(w)?.querySelectorAll<HTMLElement>(sel)[i]?.focus();
    const list = mk('ul', 'w-list');
    items.forEach((it, i) => {
      const x = btn('w-x', '', () => {
        items.splice(i, 1);
        ctx.save(w);
        ctx.redraw(w);
        again('.w-field');
      }, `Delete ${it.t}`);
      x.innerHTML = X;
      list.append(mk('li', 'w-item' + (it.done ? ' done' : ''), mk('label', '', check(it.done, (on) => {
        it.done = on;
        ctx.save(w);
        ctx.redraw(w);
        again('.w-item input', i);
      }), mk('span', '', it.t)), x));
    });
    put(box, items.length > 0 && list, adder(w, ctx, () => (ctx.redraw(w), again('.w-field'))), items.some((i) => i.done) && clear(w, ctx, () => (ctx.redraw(w), again('.w-field'))));
  },
};
function clear(w: Widget, ctx: Ctx, after: () => void): HTMLElement {
  const items = w.d.items as Todo[];
  return btn('w-link', `Clear ${items.filter((i) => i.done).length} done`, () => {
    w.d.items = items.filter((i) => !i.done);
    ctx.save(w);
    after();
  });
}
export default face;
