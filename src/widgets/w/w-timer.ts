// Focus timer: 25 minutes of work, then a 5 minute break. It saves its end time, so it keeps counting with no
// tab open. It ticks once a second, only while it runs and the tab is in view. With no background process it
// cannot alert you when no new tab is open, so it says "Work time is up" the next time one opens.
import { b, bar, big, btn, col, grow, kick, mk, pad2, put, ring, row, sm, str, type Ctx, type Face } from '../kit';

type D = { mode: 'work' | 'break'; endsAt: number | null; left: number | null; msg: string };
const DUR = { work: 25 * 60e3, break: 5 * 60e3 };
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
let tick: ReturnType<typeof setTimeout> | undefined;
function sync(ctx: Ctx): void {
  clearTimeout(tick);
  const w = ctx.all().find((x) => x.type === 'timer'), d = w?.d as D | undefined;
  if (!w || !d?.endsAt) return;
  if (Date.now() >= d.endsAt) {
    const was = d.mode;
    Object.assign(d, { mode: was === 'work' ? 'break' : 'work', endsAt: null, left: null, msg: was === 'work' ? 'Work time is up. Take a break.' : 'Break is over. Ready for the next one?' });
    ctx.save(w);
    return ctx.redraw(w);
  }
  if (document.hidden) return;
  ctx.redraw(w);
  tick = setTimeout(() => sync(ctx), 1000 - (Date.now() % 1000) + 20);
}
const face: Face = {
  clean: (d) => ({
    mode: d.mode === 'break' ? 'break' : 'work',
    endsAt: num(d.endsAt) ? d.endsAt : null,
    left: num(d.left) && (d.left as number) >= 0 ? Math.min(d.left as number, DUR.work) : null,
    msg: str(d.msg, 60),
  }),
  wake: sync,
  stop: () => clearTimeout(tick),
  removed: () => clearTimeout(tick),
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, full = DUR[d.mode];
    const left = d.endsAt ? Math.max(0, d.endsAt - Date.now()) : d.left ?? full, secs = Math.ceil(left / 1000);
    const text = `${pad2(Math.floor(secs / 60))}:${pad2(secs % 60)}`, p = 1 - left / full, label = d.mode === 'work' ? 'Work' : 'Break';
    const act = (fn: () => void) => () => {
      fn();
      ctx.save(w);
      ctx.redraw(w, '.w-btn2.primary');
      sync(ctx);
    };
    const go = () => btn('w-btn2 primary', d.endsAt ? 'Pause' : d.left !== null && d.left < full ? 'Resume' : 'Start', act(() => {
      if (d.endsAt) Object.assign(d, { left: Math.max(0, d.endsAt - Date.now()), endsAt: null });
      else Object.assign(d, { endsAt: Date.now() + (d.left ?? full), left: null, msg: '' });
    }));
    const reset = () => btn('w-btn2', 'Reset', act(() => Object.assign(d, { endsAt: null, left: null, msg: '' })));
    const modes = () => row('nw-tight', ...(['work', 'break'] as const).map((m) => {
      const bt = btn('w-mode', m === 'work' ? 'Work 25' : 'Break 5', act(() => Object.assign(d, { mode: m, endsAt: null, left: null, msg: '' })));
      bt.setAttribute('aria-pressed', String(d.mode === m));
      return bt;
    }));
    const head = kick(d.mode === 'work' ? 'Work · 25 min' : 'Break · 5 min'), clock = (cls: string) => big(text, cls);
    const msg = mk('p', 'nw-s', d.msg || (d.mode === 'work' ? 'Then a 5 minute break' : 'Then back to work'));
    msg.setAttribute('aria-live', 'polite');
    card.setAttribute('aria-label', `Focus timer, ${label.toLowerCase()}, ${Math.ceil(secs / 60)} minutes left`);
    if (z === 'c') return put(card, ring(p, 62, [b(String(Math.ceil(secs / 60))), sm('min')], 9));
    if (z === 's') {
      if (w.v === 'ring') return card.classList.add('nw-center'), put(card, ring(p, 88, [b(text), sm(label)], 8), go());
      return put(card, head, clock('md'), bar(p), grow(), row('', go(), reset()));
    }
    put(card, row('nw-fill nw-gap', w.v === 'ring' ? ring(p, 108, [b(text), sm(label)], 8) : col('', modes(), clock('xl')),
      col('nw-grow', w.v === 'ring' ? modes() : head, bar(p), msg, row('', go(), reset()))));
  },
};
export default face;

