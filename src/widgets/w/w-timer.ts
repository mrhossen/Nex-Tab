// Pomodoro timer (was the Focus timer): work, then a short break, and a long break after round 4. It saves its end
// time, so it keeps counting with no tab open. It ticks once a second, only while it runs and the tab is in view;
// the tab title shows the time left, and a soft chime (Web Audio, no sound file) plays at the end if a tab is open.
import './more.css';
import { b, bar, big, btn, col, grow, kick, mk, pad2, put, ring, row, s, sm, str, type Ctx, type Face } from '../kit';
import { seg } from '../widgets';

type Mode = 'work' | 'break' | 'long';
type D = { mode: Mode; endsAt: number | null; left: number | null; msg: string; round: number; work: number; brk: number };
const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const dur = (d: D) => (d.mode === 'work' ? d.work : d.mode === 'break' ? d.brk : 15) * 60e3;
const NAME = { work: 'Work', break: 'Break', long: 'Long break' };
const TITLE = document.title;
let tick: ReturnType<typeof setTimeout> | undefined;

function chime(): void {
  try {
    const a = new AudioContext(), t = a.currentTime;
    [660, 880].forEach((f, i) => {
      const o = a.createOscillator(), g = a.createGain();
      o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.25);
      g.gain.linearRampToValueAtTime(0.12, t + i * 0.25 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.25 + 1.2);
      o.connect(g).connect(a.destination);
      o.start(t + i * 0.25);
      o.stop(t + i * 0.25 + 1.3);
    });
    setTimeout(() => void a.close(), 2000);
  } catch {
    /* no sound is fine */
  }
}
/** Moves to the next part when the time is up: work, break, work ... and a long break after round 4. */
export function next(d: D): void {
  const was = d.mode;
  if (was === 'work') d.round = Math.min(4, d.round + 1);
  else if (was === 'long') d.round = 0;
  d.mode = was !== 'work' ? 'work' : d.round >= 4 ? 'long' : 'break';
  Object.assign(d, { endsAt: null, left: null, msg: was === 'work' ? `Round ${d.round} done. Take a ${d.mode === 'long' ? 'long ' : ''}break.` : 'Break is over. Ready for the next one?' });
}
function sync(ctx: Ctx): void {
  clearTimeout(tick);
  const w = ctx.all().find((x) => x.type === 'timer'), d = w?.d as D | undefined;
  document.title = TITLE;
  if (!w || !d?.endsAt) return;
  if (Date.now() >= d.endsAt) {
    if (!document.hidden && Date.now() - d.endsAt < 5000) chime();
    next(d);
    ctx.save(w);
    return ctx.redraw(w);
  }
  if (document.hidden) return;
  const s = Math.ceil((d.endsAt - Date.now()) / 1000);
  document.title = `${pad2(Math.floor(s / 60))}:${pad2(s % 60)} · ${NAME[d.mode]}`;
  ctx.redraw(w);
  tick = setTimeout(() => sync(ctx), 1000 - (Date.now() % 1000) + 20);
}
const dots = (d: D) => mk('div', 'nw-pom', ...[0, 1, 2, 3].map((i) => mk('i', i < d.round ? 'on' : i === d.round && d.mode === 'work' && (d.endsAt || d.left) ? 'now' : '')));
const face: Face = {
  clean: (d) => {
    const work = d.work === 50 ? 50 : 25, brk = d.brk === 10 ? 10 : 5, mode: Mode = d.mode === 'break' || d.mode === 'long' ? d.mode : 'work';
    const o: D = { mode, work, brk, round: num(d.round) ? Math.max(0, Math.min(4, Math.floor(d.round as number))) : 0, endsAt: num(d.endsAt) ? (d.endsAt as number) : null, left: null, msg: str(d.msg, 60) };
    o.left = num(d.left) && (d.left as number) >= 0 ? Math.min(d.left as number, dur(o)) : null;
    return o;
  },
  wake: sync,
  stop: () => {
    clearTimeout(tick);
    document.title = TITLE;
  },
  removed: () => {
    clearTimeout(tick);
    document.title = TITLE;
  },
  draw(card, w, ctx) {
    const d = w.d as D, z = card.dataset.z, full = dur(d);
    const left = d.endsAt ? Math.max(0, d.endsAt - Date.now()) : d.left ?? full, secs = Math.ceil(left / 1000);
    const text = `${pad2(Math.floor(secs / 60))}:${pad2(secs % 60)}`, p = 1 - left / full, label = NAME[d.mode];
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
    const skip = () => btn('w-btn2', 'Skip', act(() => next(d)), `Skip to the ${d.mode === 'work' ? 'break' : 'next round'}`);
    const modes = () => row('nw-tight', ...(['work', 'break', 'long'] as const).map((m) => {
      const bt = btn('w-mode', m === 'work' ? `Work ${d.work}` : m === 'break' ? `Break ${d.brk}` : 'Long 15', act(() => Object.assign(d, { mode: m, endsAt: null, left: null, msg: '' })));
      bt.setAttribute('aria-pressed', String(d.mode === m));
      return bt;
    }));
    const head = kick(`${label} · ${Math.min(4, d.round + (d.mode === 'work' ? 1 : 0)) || 4} of 4`);
    const msg = mk('p', 'nw-s', d.msg || (d.mode === 'work' ? `Then a ${d.round >= 3 ? 15 : d.brk} minute break` : 'Then back to work'));
    msg.setAttribute('aria-live', 'polite');
    card.setAttribute('aria-label', `Pomodoro timer, ${label.toLowerCase()}, ${Math.ceil(secs / 60)} minutes left, ${d.round} of 4 rounds done`);
    const dial = (size: number, sw: number) => ring(p, size, [b(text), sm(label)], sw);
    if (z === 'c') return put(card, ring(p, 62, [b(String(Math.ceil(secs / 60))), sm('min')], 9));
    if (z === 'p') return put(card, w.v === 'ring' ? ring(p, 48, [], 12) : dots(d), col('nw-grow nw-tight', kick(label), big(text, 'md')), go());
    if (z === 's') {
      if (w.v === 'ring') return card.classList.add('nw-center'), put(card, dial(88, 8), go());
      if (w.v === 'rounds') return put(card, head, big(text, 'md'), dots(d), grow(), row('', go(), skip()));
      return put(card, head, big(text, 'md'), bar(p), grow(), row('', go(), reset()));
    }
    if (z === 'm') {
      if (w.v === 'ring') return put(card, row('nw-fill nw-gap', dial(108, 8), col('nw-grow', modes(), msg, grow(), row('', go(), reset()))));
      return put(card, row('', modes(), grow(), w.v === 'rounds' && dots(d)), big(text, 'xl'), w.v === 'rounds' ? msg : bar(p), grow(), row('', go(), w.v === 'rounds' ? skip() : reset(), grow(), s(`Round ${Math.min(4, d.round + 1)} of 4`)));
    }
    put(card, head, w.v === 'ring' ? row('nw-fill nw-center', dial(170, 7)) : col('nw-fill nw-center', big(text, 'xxl'), w.v === 'rounds' ? dots(d) : bar(p)), modes(), msg, row('', go(), skip(), reset()));
  },
  edit(box, w, ctx) {
    const d = w.d as D, set = (k: 'work' | 'brk', v: string) => {
      d[k] = +v;
      Object.assign(d, { endsAt: null, left: null });
      ctx.save(w);
      ctx.redraw(w);
    };
    put(box, kick('Work'), seg('nwt-w', 'Work', [['25', '25 min'], ['50', '50 min']], String(d.work), (v) => set('work', v)),
      kick('Break'), seg('nwt-b', 'Break', [['5', '5 min'], ['10', '10 min']], String(d.brk), (v) => set('brk', v)),
      mk('p', 'nw-s', 'After round 4 comes a 15 minute break. Changing a length stops the timer.'));
  },
};
export default face;
