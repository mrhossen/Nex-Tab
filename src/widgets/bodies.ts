// What each widget shows. No widget needs the network or a permission.
import { node } from '../app';
import { cleanLinks, linksBody } from './links';
import type { WType } from './types';
import type { Widget } from './widgets';

export interface WCtx {
  save: (w: Widget, typing?: boolean) => void;
  refill: (w: Widget, focusFirst?: boolean) => void;
  card: (w: Widget) => HTMLElement | null;
  editing: Set<string>;
  all: () => Widget[];
  /** Shows a short message with Undo for 7 seconds. */
  toast: (text: string, undo: () => void) => void;
}

const pad2 = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const parseDay = (k: string) => {
  const [y, m, d] = k.split('-').map(Number);
  return new Date(y, m - 1, d);
};
const isDay = (k: unknown): k is string => typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k) && !isNaN(+parseDay(k));
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const X = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>';
const DUR = { work: 25 * 60e3, break: 5 * 60e3 };

type Todo = { t: string; done: boolean };
type Habit = { name: string; days: string[] };

/** The same checks run on saved widgets and on an imported backup. */
export function cleanData(type: WType, raw: unknown): Record<string, unknown> {
  const d = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const arr = (v: unknown): Record<string, unknown>[] => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object') : []);
  switch (type) {
    case 'note':
      return { text: str(d.text, 2000), color: Number.isInteger(d.color) && (d.color as number) >= 0 && (d.color as number) < 4 ? d.color : 0 };
    case 'todo':
      return { items: arr(d.items).filter((i) => typeof i.t === 'string' && i.t.trim()).slice(0, 10).map((i) => ({ t: str(i.t, 80), done: i.done === true })) };
    case 'focus':
      return { text: str(d.text, 80), day: isDay(d.day) ? d.day : '', done: d.done === true };
    case 'countdown':
      return { title: str(d.title, 30), date: isDay(d.date) ? d.date : '' };
    case 'timer':
      return {
        mode: d.mode === 'break' ? 'break' : 'work',
        endsAt: typeof d.endsAt === 'number' && Number.isFinite(d.endsAt) ? d.endsAt : null,
        left: typeof d.left === 'number' && Number.isFinite(d.left) && d.left >= 0 ? Math.min(d.left, DUR.work) : null,
        msg: str(d.msg, 60),
      };
    case 'habits':
      return {
        list: arr(d.list).filter((h) => typeof h.name === 'string' && h.name.trim()).slice(0, 4)
          .map((h) => ({ name: str(h.name, 20), days: (Array.isArray(h.days) ? h.days : []).filter(isDay).slice(-60) })),
      };
    case 'lines':
      return { text: str(d.text, 1000) };
    case 'links':
      return cleanLinks(d);
    default:
      return {};
  }
}

const field = (props: Record<string, unknown>, label: string) => {
  const f = node('input', { className: 'w-field', type: 'text', autocomplete: 'off', ...props });
  f.setAttribute('aria-label', label);
  return f;
};
const onEnter = (el: HTMLElement, fn: () => void) =>
  el.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      fn();
    }
  });
const focusIn = (ctx: WCtx, w: Widget, sel: string, i = 0) => (ctx.card(w)?.querySelectorAll<HTMLElement>(sel)[i])?.focus();

export const BODY: Record<WType, (w: Widget, body: HTMLElement, ctx: WCtx) => void> = {
  note(w, body, ctx) {
    const d = w.d as { text: string };
    const ta = node('textarea', { className: 'w-note', value: d.text, maxLength: 2000, placeholder: 'Write something…' });
    ta.setAttribute('aria-label', 'Note');
    const count = node('div', { className: 'w-count' });
    const sync = () => {
      count.textContent = ta.value.length > 1800 ? `${2000 - ta.value.length} characters left` : '';
      count.hidden = !count.textContent;
    };
    ta.addEventListener('input', () => {
      d.text = ta.value;
      sync();
      ctx.save(w, true);
    });
    sync();
    body.append(ta, count);
  },

  todo(w, body, ctx) {
    const d = w.d as { items: Todo[] };
    const list = node('ul', { className: 'w-list' });
    d.items.forEach((it, i) => {
      const cb = node('input', { type: 'checkbox', checked: it.done });
      cb.addEventListener('change', () => {
        it.done = cb.checked;
        ctx.save(w);
        ctx.refill(w);
        focusIn(ctx, w, '.w-item input', i);
      });
      const x = node('button', { type: 'button', className: 'w-x', innerHTML: X });
      x.setAttribute('aria-label', `Delete ${it.t}`);
      x.addEventListener('click', () => {
        d.items.splice(i, 1);
        ctx.save(w);
        ctx.refill(w);
        focusIn(ctx, w, '.w-field');
      });
      list.append(node('li', { className: 'w-item' + (it.done ? ' done' : '') }, [node('label', {}, [cb, node('span', { textContent: it.t })]), x]));
    });
    if (d.items.length) body.append(list);
    if (d.items.length < 10) {
      const f = field({ maxLength: 80, placeholder: d.items.length ? 'Add a task' : 'Add your first task' }, 'Add a task');
      onEnter(f, () => {
        if (!f.value.trim()) return;
        d.items.push({ t: f.value.trim(), done: false });
        ctx.save(w);
        ctx.refill(w);
        focusIn(ctx, w, '.w-field');
      });
      body.append(f);
    } else body.append(node('p', { className: 'w-sub', textContent: '10 tasks is the limit. Clear some to add more.' }));
    const done = d.items.filter((i) => i.done).length;
    if (done) {
      const clear = node('button', { type: 'button', className: 'w-link', textContent: `Clear ${done} done` });
      clear.addEventListener('click', () => {
        d.items = d.items.filter((i) => !i.done);
        ctx.save(w);
        ctx.refill(w, true);
      });
      body.append(clear);
    }
  },

  focus(w, body, ctx) {
    const d = w.d as { text: string; day: string; done: boolean };
    if (!d.text || d.day !== dayKey()) {
      const f = field({ maxLength: 80, placeholder: 'What is the one thing today?' }, 'Your focus for today');
      onEnter(f, () => {
        if (!f.value.trim()) return;
        Object.assign(d, { text: f.value.trim(), day: dayKey(), done: false });
        ctx.save(w);
        ctx.refill(w, true);
      });
      body.append(f, node('p', { className: 'w-sub', textContent: 'It clears itself tomorrow.' }));
      return;
    }
    const cb = node('input', { type: 'checkbox', checked: d.done });
    cb.addEventListener('change', () => {
      d.done = cb.checked;
      ctx.save(w);
      ctx.refill(w);
      focusIn(ctx, w, 'input[type="checkbox"]');
    });
    const change = node('button', { type: 'button', className: 'w-link', textContent: 'Change' });
    change.addEventListener('click', () => {
      d.text = '';
      ctx.save(w);
      ctx.refill(w, true);
    });
    body.append(node('label', { className: 'w-item' }, [cb, node('span', { className: 'w-focus' + (d.done ? ' done' : ''), textContent: d.text })]), change);
  },

  countdown(w, body, ctx) {
    const d = w.d as { title: string; date: string };
    if (!d.date || ctx.editing.has(w.id)) {
      const title = field({ maxLength: 30, placeholder: 'What is it? Such as Launch', value: d.title }, 'Event name');
      const date = field({ type: 'date', value: d.date }, 'Date');
      const ok = node('button', { type: 'button', className: 'w-btn2 primary', textContent: 'Save' });
      const err = node('p', { className: 'w-sub' });
      const saveIt = () => {
        if (!isDay(date.value)) {
          err.textContent = 'Pick a date.';
          date.focus();
          return;
        }
        d.title = title.value.trim() || 'the day';
        d.date = date.value;
        ctx.editing.delete(w.id);
        ctx.save(w);
        ctx.refill(w);
      };
      ok.addEventListener('click', saveIt);
      onEnter(title, saveIt);
      onEnter(date, saveIt);
      body.append(title, date, node('div', { className: 'w-row' }, [ok, err]));
      return;
    }
    const n = Math.round((+parseDay(d.date) - +parseDay(dayKey())) / 864e5);
    const when = parseDay(d.date).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
    const big = n === 0 ? 'Today' : `${Math.abs(n)} ${Math.abs(n) === 1 ? 'day' : 'days'}`;
    const sub = n === 0 ? `${d.title} is today` : n > 0 ? `until ${d.title} · ${when}` : `since ${d.title} · ${when}`;
    body.append(node('div', { className: 'w-big', textContent: big }), node('div', { className: 'w-sub', textContent: sub }));
  },

  timer(w, body, ctx) {
    const d = w.d as { mode: 'work' | 'break'; endsAt: number | null; left: number | null; msg: string };
    const clock = node('div', { className: 'w-big' });
    clock.dataset.clock = '';
    clock.setAttribute('role', 'timer');
    const modes = node('div', { className: 'w-modes' });
    (['work', 'break'] as const).forEach((m) => {
      const b = node('button', { type: 'button', className: 'w-mode', textContent: m === 'work' ? 'Work 25' : 'Break 5' });
      b.setAttribute('aria-pressed', String(d.mode === m));
      b.addEventListener('click', () => {
        Object.assign(d, { mode: m, endsAt: null, left: null, msg: '' });
        ctx.save(w);
        ctx.refill(w);
        syncTimer(ctx);
      });
      modes.append(b);
    });
    const go = node('button', {
      type: 'button', className: 'w-btn2 primary',
      textContent: d.endsAt ? 'Pause' : d.left !== null && d.left < DUR[d.mode] ? 'Resume' : 'Start',
    });
    go.addEventListener('click', () => {
      if (d.endsAt) {
        d.left = Math.max(0, d.endsAt - Date.now());
        d.endsAt = null;
      } else {
        d.endsAt = Date.now() + (d.left ?? DUR[d.mode]);
        d.left = null;
        d.msg = '';
      }
      ctx.save(w);
      ctx.refill(w);
      syncTimer(ctx);
      focusIn(ctx, w, '.w-btn2.primary');
    });
    const reset = node('button', { type: 'button', className: 'w-btn2', textContent: 'Reset' });
    reset.addEventListener('click', () => {
      Object.assign(d, { endsAt: null, left: null, msg: '' });
      ctx.save(w);
      ctx.refill(w);
      syncTimer(ctx);
    });
    const msg = node('p', { className: 'w-sub', textContent: d.msg });
    msg.setAttribute('aria-live', 'polite');
    body.append(modes, clock, node('div', { className: 'w-row' }, [go, reset]), msg);
    paintClock(w, clock);
  },

  habits(w, body, ctx) {
    const d = w.d as { list: Habit[] };
    const today = dayKey(), days: Date[] = [];
    for (let i = 6; i >= 0; i--) {
      const t = new Date();
      t.setDate(t.getDate() - i);
      days.push(t);
    }
    d.list.forEach((h, hi) => {
      const set = new Set(h.days);
      let streak = 0;
      for (let i = 0, t = new Date(); i <= 400; i++, t.setDate(t.getDate() - 1)) {
        if (set.has(dayKey(t))) streak++;
        else if (i > 0) break;
      }
      const dots = node('div', { className: 'w-dots' });
      days.forEach((day, di) => {
        const k = dayKey(day), on = set.has(k);
        const b = node('button', { type: 'button', className: 'w-day' + (k === today ? ' today' : ''), title: day.toLocaleDateString(undefined, { weekday: 'long' }) });
        b.setAttribute('aria-pressed', String(on));
        b.setAttribute('aria-label', `${h.name}, ${day.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}`);
        b.addEventListener('click', () => {
          h.days = on ? h.days.filter((x) => x !== k) : [...h.days, k].sort().slice(-60);
          ctx.save(w);
          ctx.refill(w);
          ctx.card(w)?.querySelectorAll('.w-habit')[hi]?.querySelectorAll<HTMLElement>('.w-day')[di]?.focus();
        });
        dots.append(b);
      });
      const x = node('button', { type: 'button', className: 'w-x', innerHTML: X });
      x.setAttribute('aria-label', `Delete ${h.name}`);
      x.addEventListener('click', () => {
        d.list.splice(hi, 1);
        ctx.save(w);
        ctx.refill(w, true);
      });
      const top = node('div', { className: 'w-habit-top w-item' }, [
        node('span', { className: 'w-habit-name', textContent: h.name }),
        node('span', { className: 'w-streak', textContent: streak ? `${streak}-day streak` : 'No streak yet' }),
        x,
      ]);
      body.append(node('div', { className: 'w-habit' }, [top, dots]));
    });
    if (d.list.length < 4) {
      const f = field({ maxLength: 20, placeholder: d.list.length ? 'Add a habit' : 'Add a habit, such as Read' }, 'Add a habit');
      onEnter(f, () => {
        if (!f.value.trim()) return;
        d.list.push({ name: f.value.trim(), days: [] });
        ctx.save(w);
        ctx.refill(w);
        focusIn(ctx, w, '.w-field');
      });
      body.append(f);
    }
  },

  lines(w, body, ctx) {
    const d = w.d as { text: string };
    const lines = d.text.split('\n').map((l) => l.trim()).filter(Boolean);
    if (!lines.length || ctx.editing.has(w.id)) {
      const ta = node('textarea', { className: 'w-field', value: d.text, maxLength: 1000, placeholder: 'Write a few lines, one per line. A different one shows each day.' });
      ta.setAttribute('aria-label', 'Your lines, one per line');
      const ok = node('button', { type: 'button', className: 'w-btn2 primary', textContent: 'Save' });
      ok.addEventListener('click', () => {
        d.text = ta.value;
        ctx.editing.delete(w.id);
        ctx.save(w);
        ctx.refill(w);
      });
      body.append(ta, node('div', { className: 'w-row' }, [ok]));
      return;
    }
    const dayNo = Math.floor(+parseDay(dayKey()) / 864e5);
    const i = (((dayNo + (lineShift[w.id] ?? 0)) % lines.length) + lines.length) % lines.length;
    const next = node('button', { type: 'button', className: 'w-link', textContent: 'Show another', hidden: lines.length < 2 });
    next.addEventListener('click', () => {
      lineShift[w.id] = (lineShift[w.id] ?? 0) + 1;
      ctx.refill(w);
      focusIn(ctx, w, '.w-link');
    });
    body.append(node('p', { className: 'w-line', textContent: lines[i] }), next);
  },

  year(_w, body) {
    const now = new Date(), y = now.getFullYear();
    const start = new Date(y, 0, 1), end = new Date(y + 1, 0, 1);
    const pct = ((+now - +start) / (+end - +start)) * 100;
    const left = Math.round((+end - +parseDay(dayKey())) / 864e5) - 1;
    const bar = node('div', { className: 'w-bar' }, [node('span')]);
    (bar.firstChild as HTMLElement).style.width = pct.toFixed(1) + '%';
    bar.setAttribute('role', 'img');
    bar.setAttribute('aria-label', `${pct.toFixed(1)}% of ${y} has passed`);
    body.append(node('div', { className: 'w-big', textContent: pct.toFixed(1) + '%' }), bar, node('div', { className: 'w-sub', textContent: `${y} · ${left} ${left === 1 ? 'day' : 'days'} left` }));
  },
  links: (w, body, ctx) => linksBody(w, body, ctx, ctx.toast),
};
const lineShift: Record<string, number> = {};

/* ---------- Focus timer ----------
   It saves its end time, so it keeps counting with no tab open. The page ticks once a second, and only
   while a timer runs and the tab is visible. With no background process it can't alert you when no new
   tab is open, so it says "Work time is up" the next time one opens. */
function paintClock(w: Widget, el: HTMLElement): void {
  const d = w.d as { mode: 'work' | 'break'; endsAt: number | null; left: number | null };
  const left = d.endsAt ? Math.max(0, d.endsAt - Date.now()) : d.left ?? DUR[d.mode];
  const secs = Math.ceil(left / 1000);
  el.textContent = `${pad2(Math.floor(secs / 60))}:${pad2(secs % 60)}`;
}
let tick: ReturnType<typeof setTimeout> | undefined;
export const stopTimer = () => clearTimeout(tick);
export function syncTimer(ctx: WCtx): void {
  clearTimeout(tick);
  const w = ctx.all().find((x) => x.type === 'timer');
  const d = w?.d as { mode: 'work' | 'break'; endsAt: number | null; left: number | null; msg: string } | undefined;
  if (!w || !d?.endsAt) return;
  if (Date.now() >= d.endsAt) {
    const was = d.mode;
    Object.assign(d, { mode: was === 'work' ? 'break' : 'work', endsAt: null, left: null, msg: was === 'work' ? 'Work time is up. Take a break.' : 'Break is over. Ready for the next one?' });
    ctx.save(w);
    ctx.refill(w);
    return;
  }
  if (document.hidden) return;
  const el = ctx.card(w)?.querySelector<HTMLElement>('[data-clock]');
  if (el) paintClock(w, el);
  tick = setTimeout(() => syncTimer(ctx), 1000 - (Date.now() % 1000) + 20);
}

/** A new day: refresh the cards that depend on the date. */
let lastDay = dayKey();
export function onDayChange(ctx: WCtx): void {
  if (dayKey() === lastDay) return;
  lastDay = dayKey();
  ctx.all().filter((w) => ['focus', 'countdown', 'habits', 'lines', 'year'].includes(w.type)).forEach((w) => ctx.refill(w));
}
