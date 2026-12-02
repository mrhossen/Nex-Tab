// Widgets: small cards you drag by the top bar and resize from the corner. This file loads only once a
// widget is on the page. Each widget is its own chrome.storage.sync item, so it follows you to other
// computers and stays well inside Chrome's 8 KB limit per item.
import '../styles/widgets.css';
import { $, node, stage } from '../app';
import { drop, put, stable } from '../core/store';
import { BODY, cleanData, onDayChange, stopTimer, syncTimer, type WCtx } from './bodies';
import { adoptProjects, dropProjects, pasteLink, restoreProjects, takeProjects } from './links';
import { MAX_WIDGETS, widgetCounts, WTYPES, type WType } from './types';

export interface Widget {
  id: string;
  type: WType;
  /** Where the card sits between the left and right (or top and bottom) edges, 0 to 1, so it keeps its side on any screen. */
  fx: number;
  fy: number;
  w: number;
  h: number;
  d: Record<string, unknown>;
}

const MAX_W = 520, MAX_H = 460, EDGE = 16, TOP = 16, BOTTOM = 72;
export const NOTE_HUES = [95, 150, 235, 350];
const SLOTS: [number, number][] = [[0, 0], [1, 0], [0, 1], [1, 1]];
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const frac = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, 0, 1) : 0);
const uid = () => Math.random().toString(36).slice(2, 9);
const ICON = {
  x: '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>',
  edit: '<svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 2.5 11.5 4.5 5 11H3V9z"/></svg>',
  grip: '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" aria-hidden="true"><path d="M9 3 3 9M9 6.5 6.5 9"/></svg>',
};

/** The same checks run on saved widgets, on changes from other devices, and on an imported backup. */
export function readWidgets(arr: unknown): Widget[] {
  const out: Widget[] = [];
  const count: Partial<Record<WType, number>> = {};
  for (const raw of Array.isArray(arr) ? arr : []) {
    const w = raw as Partial<Widget> | null;
    if (!w || typeof w.type !== 'string' || !(w.type in WTYPES) || out.length >= MAX_WIDGETS) continue;
    const type = w.type as WType, T = WTYPES[type];
    count[type] = (count[type] ?? 0) + 1;
    if ((count[type] ?? 0) > T.max) continue;
    const id = typeof w.id === 'string' && /^[a-z0-9]{1,12}$/.test(w.id) && !out.some((o) => o.id === w.id) ? w.id : uid();
    out.push({
      id, type, fx: frac(w.fx), fy: frac(w.fy),
      w: clamp(Number(w.w) || T.w, T.min[0], MAX_W), h: clamp(Number(w.h) || T.h, T.min[1], MAX_H),
      d: cleanData(type, w.d),
    });
  }
  return out;
}

let widgets: Widget[] = [];
/** The last known stored state, kept in step with local saves, so a partial change from elsewhere merges cleanly. */
let remote: Record<string, unknown> = {};
const box = $('widgets');

/* ---------- Saving ---------- */
let savedIds: string[] = [];
function saveList(): void {
  const ids = widgets.map((w) => w.id);
  for (const id of savedIds) if (!ids.includes(id)) drop('w_' + id);
  savedIds = ids;
  for (const k of Object.keys(remote)) if (k.startsWith('w_') && !ids.includes(k.slice(2))) delete remote[k];
  remote.wl = ids;
  put('wl', ids);
  saveCounts();
}
/** Saves one widget. Typing waits a little longer, so a note costs one write per pause, not per key. */
export const saveWidget = (w: Widget, typing = false): void => {
  remote['w_' + w.id] = JSON.parse(JSON.stringify(w));
  put('w_' + w.id, w, typing ? 1200 : 250);
};

/* ---------- Geometry ---------- */
const narrow = () => matchMedia('(max-width: 760px)').matches;
function size(w: Widget) {
  const W = stage.clientWidth, H = stage.clientHeight;
  return { W, H, ww: Math.min(w.w, W - 2 * EDGE), hh: Math.min(w.h, H - TOP - BOTTOM) };
}
function place(card: HTMLElement, w: Widget): void {
  const { W, H, ww, hh } = size(w);
  card.style.left = EDGE + w.fx * Math.max(0, W - ww - 2 * EDGE) + 'px';
  card.style.top = TOP + w.fy * Math.max(0, H - hh - TOP - BOTTOM) + 'px';
  card.style.width = ww + 'px';
  card.style.height = hh + 'px';
}
function setPos(w: Widget, x: number, y: number): void {
  const { W, H, ww, hh } = size(w);
  const spanX = W - ww - 2 * EDGE, spanY = H - hh - TOP - BOTTOM;
  w.fx = spanX > 0 ? clamp((x - EDGE) / spanX, 0, 1) : 0;
  w.fy = spanY > 0 ? clamp((y - TOP) / spanY, 0, 1) : 0;
}
const cardOf = (w: Widget) => box.querySelector<HTMLElement>(`[data-id="${w.id}"]`);
function resizeTo(w: Widget, x: number, y: number, nw: number, nh: number): void {
  const T = WTYPES[w.type], { W, H } = size(w);
  w.w = clamp(nw, T.min[0], Math.min(MAX_W, W - x - EDGE));
  w.h = clamp(nh, T.min[1], Math.min(MAX_H, H - y - BOTTOM));
  setPos(w, x, y);
}
function startDrag(e: PointerEvent, w: Widget, mode: 'move' | 'resize'): void {
  if (e.button !== 0 || narrow() || (e.target as Element).closest('.w-btn')) return;
  e.preventDefault();
  const card = cardOf(w), handle = e.currentTarget as HTMLElement;
  if (!card) return;
  const sx = e.clientX, sy = e.clientY, x0 = card.offsetLeft, y0 = card.offsetTop, w0 = w.w, h0 = w.h;
  box.append(card); // bring to front
  card.classList.add('moving');
  try {
    handle.setPointerCapture(e.pointerId);
  } catch {}
  const move = (ev: PointerEvent) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (mode === 'move') setPos(w, x0 + dx, y0 + dy);
    else resizeTo(w, x0, y0, w0 + dx, h0 + dy);
    place(card, w);
  };
  const up = () => {
    handle.removeEventListener('pointermove', move);
    handle.removeEventListener('pointerup', up);
    handle.removeEventListener('pointercancel', up);
    card.classList.remove('moving');
    widgets.push(widgets.splice(widgets.indexOf(w), 1)[0]); // keep the stacking order
    saveWidget(w);
    saveList();
  };
  handle.addEventListener('pointermove', move);
  handle.addEventListener('pointerup', up);
  handle.addEventListener('pointercancel', up);
}
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function arrowKeys(e: KeyboardEvent, w: Widget, mode: 'move' | 'resize'): void {
  const a = ARROWS[e.key];
  const card = cardOf(w);
  if (!a || narrow() || !card || e.target !== e.currentTarget) return;
  e.preventDefault();
  e.stopPropagation();
  const step = e.shiftKey ? 40 : 10, x = card.offsetLeft, y = card.offsetTop;
  if (mode === 'move') setPos(w, x + a[0] * step, y + a[1] * step);
  else resizeTo(w, x, y, w.w + a[0] * step, w.h + a[1] * step);
  place(card, w);
  saveWidget(w, true);
}
addEventListener('resize', () => widgets.forEach((w) => { const c = cardOf(w); if (c) place(c, w); }));

/* ---------- Cards ---------- */
const editingIds = new Set<string>();
const ctx: WCtx = {
  save: saveWidget,
  refill: (w, focusFirst) => fillBody(w, focusFirst),
  card: (w) => cardOf(w),
  editing: editingIds,
  all: () => widgets,
  toast: (text, fn) => showToast(text, fn),
};

function render(): void {
  box.replaceChildren(...widgets.map(buildCard));
  syncTimer(ctx);
}
function buildCard(w: Widget): HTMLElement {
  const T = WTYPES[w.type];
  const card = node('section', { className: 'widget surface' });
  card.dataset.id = w.id;
  card.dataset.type = w.type;
  card.setAttribute('aria-label', T.name);
  if (w.type === 'note') card.style.setProperty('--nh', String(NOTE_HUES[w.d.color as number] ?? NOTE_HUES[0]));
  const head = node('div', { className: 'w-head', tabIndex: 0 });
  head.setAttribute('role', 'button');
  head.setAttribute('aria-label', `Move ${T.name}. Drag, or use the arrow keys.`);
  head.append(node('span', { className: 'w-title', textContent: T.name }));
  if (w.type === 'note') {
    const color = node('button', { type: 'button', className: 'w-btn', title: 'Change color' }, [node('span', { className: 'w-dot' })]);
    color.setAttribute('aria-label', 'Change note color');
    color.addEventListener('click', () => {
      w.d.color = ((w.d.color as number) + 1) % 4;
      card.style.setProperty('--nh', String(NOTE_HUES[w.d.color as number]));
      saveWidget(w);
    });
    head.append(color);
  }
  if (w.type === 'countdown' || w.type === 'lines' || w.type === 'links') {
    const ed = node('button', { type: 'button', className: 'w-btn', title: 'Edit', innerHTML: ICON.edit });
    ed.setAttribute('aria-label', `Edit ${T.name}`);
    ed.addEventListener('click', () => {
      if (editingIds.has(w.id)) editingIds.delete(w.id);
      else editingIds.add(w.id);
      fillBody(w, true);
    });
    head.append(ed);
  }
  const close = node('button', { type: 'button', className: 'w-btn', title: 'Remove', innerHTML: ICON.x });
  close.setAttribute('aria-label', `Remove ${T.name}`);
  close.addEventListener('click', () => removeWidget(w));
  head.append(close);
  head.addEventListener('pointerdown', (e) => startDrag(e, w, 'move'));
  head.addEventListener('keydown', (e) => arrowKeys(e, w, 'move'));
  const body = node('div', { className: 'w-body' });
  const grip = node('button', { type: 'button', className: 'w-resize', innerHTML: ICON.grip });
  grip.setAttribute('aria-label', `Resize ${T.name}. Drag, or use the arrow keys.`);
  grip.addEventListener('pointerdown', (e) => startDrag(e, w, 'resize'));
  grip.addEventListener('keydown', (e) => arrowKeys(e, w, 'resize'));
  card.append(head, body, grip);
  if (w.type === 'links')
    card.addEventListener('paste', (e) => {
      if ((e.target as Element).closest('input, textarea') || !pasteLink(w, e.clipboardData?.getData('text') ?? '')) return;
      e.preventDefault();
      e.stopPropagation();
      fillBody(w);
      [...card.querySelectorAll<HTMLElement>('.pl-link')].pop()?.focus();
    });
  BODY[w.type](w, body, ctx);
  place(card, w);
  return card;
}
function fillBody(w: Widget, focusFirst = false): void {
  const body = cardOf(w)?.querySelector<HTMLElement>('.w-body');
  if (!body) return;
  body.replaceChildren();
  BODY[w.type](w, body, ctx);
  if (focusFirst) body.querySelector<HTMLElement>('input, textarea, button')?.focus();
}

/* ---------- Adding and removing ---------- */
function freeSlot(): [number, number] {
  const taken = (sx: number, sy: number) => widgets.some((w) => Math.abs(w.fx - sx) < 0.2 && Math.abs(w.fy - sy) < 0.2);
  return SLOTS.find(([sx, sy]) => !taken(sx, sy)) ?? [0.5, 0.5];
}
export function addWidget(type: WType): void {
  const T = WTYPES[type];
  if (widgets.length >= MAX_WIDGETS || widgets.filter((w) => w.type === type).length >= T.max) return;
  const [fx, fy] = freeSlot();
  const w: Widget = { id: uid(), type, fx, fy, w: T.w, h: T.h, d: cleanData(type, type === 'links' ? { projects: [{ name: 'My project', links: [] }] } : {}) };
  if (type === 'links') adoptProjects(w);
  widgets.push(w);
  saveWidget(w);
  saveList();
  render();
  const card = cardOf(w);
  (card?.querySelector<HTMLElement>('.w-body input, .w-body textarea, .w-body button') ?? card?.querySelector<HTMLElement>('.w-head'))?.focus();
}

let onUndo: (() => void) | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const toast = node('div', { className: 'toast surface', hidden: true }, [node('span', { id: 'toastText' })]);
toast.setAttribute('role', 'status');
const undo = node('button', { className: 'w-btn2', type: 'button', textContent: 'Undo' });
toast.append(undo);
stage.append(toast);
function hideToast(): void {
  toast.hidden = true;
  onUndo = null;
}
function showToast(text: string, fn: () => void): void {
  onUndo = fn;
  toast.querySelector('#toastText')!.textContent = text;
  toast.hidden = false;
  undo.focus();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 7000);
}
function removeWidget(w: Widget): void {
  const i = widgets.indexOf(w);
  if (i < 0) return;
  widgets.splice(i, 1);
  editingIds.delete(w.id);
  if (w.type === 'timer') stopTimer();
  if (w.type === 'links') dropProjects(w);
  saveList();
  render();
  showToast(`Removed ${WTYPES[w.type].name}.`, () => {
    if (widgets.length >= MAX_WIDGETS || widgets.filter((o) => o.type === w.type).length >= WTYPES[w.type].max) return;
    widgets.splice(i, 0, w);
    if (w.type === 'links') restoreProjects(w);
    saveWidget(w);
    saveList();
    render();
    cardOf(w)?.querySelector<HTMLElement>('.w-head')?.focus();
  });
}
undo.addEventListener('click', () => {
  const fn = onUndo;
  hideToast();
  fn?.();
});

/** Tidy up: every card goes back to a corner at its normal size. */
export function tidy(): void {
  widgets.forEach((w, i) => {
    const [fx, fy] = SLOTS[i];
    Object.assign(w, { fx, fy, w: WTYPES[w.type].w, h: WTYPES[w.type].h });
    saveWidget(w);
  });
  render();
}

/* ---------- Loading and syncing ---------- */
function fromStore(): Widget[] {
  const ids = Array.isArray(remote.wl) ? (remote.wl as unknown[]) : [];
  return readWidgets(ids.map((id) => remote['w_' + id]));
}
export function start(all: Record<string, unknown>): void {
  takeProjects(all);
  remote = { ...all };
  widgets = fromStore();
  savedIds = widgets.map((w) => w.id);
  saveCounts();
  render();
}
function saveCounts(): void {
  widgetCounts.total = widgets.length;
  for (const t of Object.keys(WTYPES) as WType[]) widgetCounts[t] = widgets.filter((w) => w.type === t).length;
  dispatchEvent(new Event('nexchrome:widgets'));
}
/** A change from another tab or device. Cards someone is typing in here are left alone. */
export function takeRemote(data: Record<string, unknown>): void {
  Object.assign(remote, data);
  const next = fromStore();
  if (takeProjects(data) && stable(next) === stable(widgets)) {
    const lw = widgets.find((w) => w.type === 'links');
    const typing = document.activeElement?.matches('input, textarea') && cardOf(lw!)?.contains(document.activeElement);
    if (lw && !typing) {
      const i = [...(cardOf(lw)?.querySelectorAll('button, a') ?? [])].indexOf(document.activeElement as Element);
      fillBody(lw);
      if (i >= 0) cardOf(lw)?.querySelectorAll<HTMLElement>('button, a')[i]?.focus();
    }
    return;
  }
  if (stable(next) === stable(widgets)) return;
  const busy = widgets.find((w) => cardOf(w)?.contains(document.activeElement));
  widgets = next.map((w) => (busy && w.id === busy.id ? busy : w));
  savedIds = widgets.map((w) => w.id);
  saveCounts();
  if (busy) {
    for (const w of widgets) if (w !== busy) { const c = cardOf(w); if (c) c.replaceWith(buildCard(w)); else box.append(buildCard(w)); }
    box.querySelectorAll<HTMLElement>('.widget').forEach((c) => !widgets.some((w) => w.id === c.dataset.id) && c.remove());
    syncTimer(ctx);
  } else render();
}
/** Replaces every widget, from an imported backup. */
export function replaceAll(list: unknown): void {
  widgets.filter((w) => w.type === 'links').forEach(dropProjects);
  widgets = readWidgets(list);
  widgets.forEach((w) => {
    if (w.type === 'links') adoptProjects(w);
    saveWidget(w);
  });
  saveList();
  render();
}

document.addEventListener('visibilitychange', () => {
  syncTimer(ctx);
  if (!document.hidden) onDayChange(ctx);
});
