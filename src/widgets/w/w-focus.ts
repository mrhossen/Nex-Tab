// Today's focus: one line for the day. It clears itself tomorrow.
import { btn, check, col, dayKey, field, grow, isDay, kick, mk, onEnter, put, str, type Face, type Widget, type Ctx } from '../kit';

type D = { text: string; day: string; done: boolean };
const ask = (w: Widget, ctx: Ctx, pill: boolean) => {
  const f = field({ maxLength: 80, placeholder: pill ? "Today's focus" : 'What is the one thing today?' }, 'Your focus for today');
  onEnter(f, () => {
    if (!f.value.trim()) return;
    Object.assign(w.d, { text: f.value.trim(), day: dayKey(), done: false });
    ctx.save(w);
    ctx.redraw(w, 'input');
  });
  return f;
};
const face: Face = {
  clean: (d) => ({ text: str(d.text, 80), day: isDay(d.day) ? d.day : '', done: d.done === true }),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, pill = z === 'p';
    if (!d.text || d.day !== dayKey()) return put(card, !pill && kick("Today's focus"), ask(w, ctx, pill), !pill && mk('p', 'nw-s', 'It clears itself tomorrow.'));
    const cb = check(d.done, (on) => {
      d.done = on;
      ctx.save(w);
      ctx.redraw(w);
    }, pill ? 'Done' : undefined);
    const text = (cls: string) => mk('div', cls + (d.done ? ' nw-done' : ''), d.text);
    if (pill) return put(card, mk('label', 'nw-task', cb), col('nw-grow nw-tight', kick("Today's focus"), text('nw-t nw-el')));
    put(card, kick("Today's focus"), text('nw-focus' + (w.v === 'big' ? ' big' : '')), grow(), mk('label', 'nw-task', cb, mk('span', '', d.done ? 'Done' : 'Mark as done')));
  },
  edit(box, w, ctx) {
    const f = ask(w, ctx, false);
    f.value = (w.d as D).day === dayKey() ? (w.d as D).text : '';
    onEnter(f, () => ctx.close(w));
    put(box, f, btn('w-btn2 primary', 'Save', () => f.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))));
  },
};
export default face;
