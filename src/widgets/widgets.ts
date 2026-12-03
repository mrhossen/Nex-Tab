// Widgets: cards in six shapes on an 86 px grid. A card remembers the corner it is nearest to and how many grid
// steps it sits from it, so a tidy column stays tidy on any screen size. Drag a card anywhere that is not a
// control; its round button opens its size, design, style and color. Each widget's face is its own small file,
// loaded only when that widget is on the page. Each widget is its own chrome.storage.sync item (w_<id>).
import '../styles/widgets.css';
import { $, app, stage } from '../app';
import { drop, put, stable } from '../core/store';
import { btn, clamp, mk, type Ctx, type Face, type Widget } from './kit';
import { firstShape, MAX_WIDGETS, PERMS, ROOM, SIZES, TOTAL, widgetCounts, WTYPES, type Shape, type WType } from './types';

export type { Widget };
export const HUES = [255, 160, 70, 30, 345, 300];
export const STYLES = [['card', 'Card'], ['tint', 'Tinted'], ['solid', 'Solid'], ['clear', 'Clear'], ['photo', 'Photo'], ['pat', 'Pattern']];
export const PICS = [['moon', 'Moon'], ['tide', 'Tide'], ['dunes', 'Dunes'], ['mist', 'Mist'], ['bloom', 'Bloom'], ['sage', 'Sage']];
export const PATS = [['waves', 'Waves'], ['arcs', 'Arcs'], ['folds', 'Folds'], ['ripples', 'Ripples'], ['bubbles', 'Bubbles'], ['glow', 'Glow']];
/** Sticky note colors from before 0.10, matched to the nearest of the six colors. */
const OLD_NOTE = [3, 2, 1, 5];
const EDGE = 16, TOP = 16, PITCH = 86;
const uid = () => Math.random().toString(36).slice(2, 9);
const ofList = (v: unknown, list: string[][], dflt: string) => (list.some(([x]) => x === v) ? (v as string) : dflt);
const cost = (z: Shape) => SIZES[z][3];

/* ---------- Faces: one file per widget ---------- */
const FILES = import.meta.glob<{ default: Face }>('./w/w-*.ts');
export const FACES: Partial<Record<WType, Face>> = {};
export async function faces(types: string[]): Promise<void> {
  await Promise.all([...new Set(types)].filter((t) => t in WTYPES && !FACES[t as WType]).map(async (t) => {
    const f = FILES[`./w/w-${t}.ts`];
    if (f) FACES[t as WType] = (await f()).default;
  }));
}
/** Pictures for the Photo style load only when a card uses it. Your own photo stays on this computer. */
let pics: Record<string, { src: string; lit?: boolean }> | null = null;
const OWN_PIC = 'nx-wpic';
export async function loadPics(): Promise<void> {
  if (pics) return;
  pics = { ...(await import('./pics')).PICS };
  try {
    const own = JSON.parse(localStorage.getItem(OWN_PIC) || 'null');
    if (own && /^data:image\/(webp|jpeg|png);/.test(own.src)) pics.own = own;
  } catch {}
}

/* ---------- Reading saved widgets ---------- */
/** The nearest shape to a card from before 0.10, which had a free size. */
function nearest(zs: string, w: number, h: number): Shape {
  let best = zs[0] as Shape;
  for (const z of zs as unknown as Shape[]) if (Math.abs(SIZES[z][1] - w) + Math.abs(SIZES[z][2] - h) < Math.abs(SIZES[best][1] - w) + Math.abs(SIZES[best][2] - h)) best = z;
  return best;
}
/** The same checks run on saved widgets, on changes from other devices, and on an imported backup.
 *  Faces must be loaded first. Cards that do not fit in the room shrink, or are left out. */
export function readWidgets(list: unknown, moved?: Set<string>): Widget[] {
  const out: Widget[] = [];
  for (const raw of Array.isArray(list) ? list : []) {
    const w = raw as Record<string, unknown> | null;
    if (!w || typeof w.type !== 'string' || !(w.type in WTYPES)) continue;
    const type = w.type as WType, T = WTYPES[type], d = (w.d && typeof w.d === 'object' ? w.d : {}) as Record<string, unknown>;
    const pg = Number.isInteger(w.pg) && (w.pg as number) >= 0 && (w.pg as number) < 6 ? (w.pg as number) : undefined;
    const old = typeof w.fx === 'number';
    let z: Shape = typeof w.z === 'string' && w.z.length === 1 && T.z.includes(w.z) ? (w.z as Shape) : old ? nearest(T.z.replace(/[cp]/g, '') || T.z, Number(w.w) || 0, Number(w.h) || 0) : firstShape(type);
    while (!fits({ type, z, pg }, out) && T.z.indexOf(z) > 0) z = T.z[T.z.indexOf(z) - 1] as Shape;
    if (!fits({ type, z, pg }, out)) continue;
    const id = typeof w.id === 'string' && /^[a-z0-9]{1,12}$/.test(w.id) && !out.some((o) => o.id === w.id) ? w.id : uid();
    const c = old && type === 'note' ? (OLD_NOTE[d.color as number] ?? 3) : Number.isInteger(w.c) && (w.c as number) >= 0 && (w.c as number) <= 6 ? (w.c as number) : 0;
    const a = typeof w.a === 'string' && /^[tb][lr]$/.test(w.a) ? w.a : old ? ((w.fy as number) < 0.5 ? 't' : 'b') + ((w.fx as number) < 0.5 ? 'l' : 'r') : 'tr';
    if (old || typeof w.a !== 'string') moved?.add(id);
    out.push({
      id, type, z, c, a,
      v: ofList(w.v, T.v, T.v[0][0]),
      k: ofList(w.k, STYLES, type === 'note' ? 'tint' : 'card'),
      b: typeof w.b === 'string' && (w.b === 'own' || PICS.some(([x]) => x === w.b)) ? w.b : 'moon',
      p: ofList(w.p, PATS, 'waves'),
      gx: clamp(Number(w.gx) || 0, 0, 40), gy: clamp(Number(w.gy) || 0, 0, 40),
      d: FACES[type]?.clean(d) ?? {},
      ...(pg === undefined ? {} : { pg }),
    });
  }
  return out;
}
/** Whether a card fits on its page, or on every page, beside the others: room, cards per page, and how many of its type.
 *  Project links and the Reading list keep one list each, so there is one of them in all. */
function fits(w: Pick<Widget, 'type' | 'z' | 'pg'>, others: Widget[]): boolean {
  const one = w.type === 'links' || w.type === 'read';
  if (others.length >= TOTAL || (one && others.some((o) => o.type === w.type))) return false;
  return (w.pg === undefined ? app.pages.map((p) => p.n) : [w.pg]).every((n) => {
    const on = others.filter((o) => o.pg === undefined || o.pg === n);
    return on.length < MAX_WIDGETS && on.reduce((t, o) => t + cost(o.z), 0) + cost(w.z) <= ROOM && on.filter((o) => o.type === w.type).length < WTYPES[w.type].max;
  });
}

let widgets: Widget[] = [];
/** The last known stored state, kept in step with local saves, so a partial change from elsewhere merges cleanly. */
let remote: Record<string, unknown> = {};
const box = $('widgets');
/** The cards on the page on screen: its own, and those set to Every page. */
const here = (w: Widget) => w.pg === undefined || w.pg === app.s.set;
const shown = () => widgets.filter(here);
const used = () => shown().reduce((n, w) => n + cost(w.z), 0);
/** The page a new card goes on: the one on screen, or every page while there is only one. */
const newPg = () => (app.pages.length > 1 ? app.s.set : undefined);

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
const saveWidget = (w: Widget, typing = false): void => {
  remote['w_' + w.id] = JSON.parse(JSON.stringify(w));
  put('w_' + w.id, w, typing ? 1200 : 250);
};
function saveCounts(): void {
  const sh = shown();
  widgetCounts.total = sh.length;
  widgetCounts.used = used();
  for (const t of Object.keys(WTYPES) as WType[]) widgetCounts[t] = (t === 'links' || t === 'read' ? widgets : sh).filter((w) => w.type === t).length;
  dispatchEvent(new Event('nexchrome:widgets'));
}

/* ---------- Where a card sits ---------- */
const narrow = () => matchMedia('(max-width: 760px)').matches;
/** In a narrow window the cards sit in one row along the bottom, and nothing is bigger than Medium. */
const viewZ = (w: Widget): Shape => (narrow() && (w.z === 'l' || w.z === 'x') ? 'm' : w.z);
const bottomGap = () => (stage.hasAttribute('data-dock') && !stage.hasAttribute('data-dock-hide') ? 104 : 72);
const slotOf = (w: Widget) => box.querySelector<HTMLElement>(`.nw-slot[data-id="${w.id}"]`);
function spotOf(w: Pick<Widget, 'z' | 'a' | 'gx' | 'gy'>, x?: number, y?: number) {
  const [, cw, ch] = SIZES[w.z], W = stage.clientWidth, H = stage.clientHeight, B = bottomGap();
  if (x === undefined || y === undefined) {
    x = w.a[1] === 'l' ? EDGE + w.gx * PITCH : W - EDGE - cw - w.gx * PITCH;
    y = w.a[0] === 't' ? TOP + w.gy * PITCH : H - B - ch - w.gy * PITCH;
  }
  return { x: clamp(x, EDGE, Math.max(EDGE, W - EDGE - cw)), y: clamp(y, TOP, Math.max(TOP, H - B - ch)), cw, ch, W, H, B };
}
function place(slot: HTMLElement, w: Widget): void {
  if (narrow()) return void (slot.style.left = slot.style.top = '');
  const { x, y } = spotOf(w);
  slot.style.left = x + 'px';
  slot.style.top = y + 'px';
}
/** Where a card at x, y would settle: the nearest corner, and whole grid steps from it unless Alt is held. */
function snap(w: Widget, x: number, y: number, free: boolean) {
  const { x: cx, y: cy, cw, ch, W, H, B } = spotOf(w, x, y);
  const a = (cy + ch / 2 < (H - B + TOP) / 2 ? 't' : 'b') + (cx + cw / 2 < W / 2 ? 'l' : 'r');
  const gx = (a[1] === 'l' ? cx - EDGE : W - EDGE - cw - cx) / PITCH, gy = (a[0] === 't' ? cy - TOP : H - B - ch - cy) / PITCH;
  const r = (v: number) => Math.max(0, free ? +v.toFixed(2) : Math.round(v));
  return { a, gx: r(gx), gy: r(gy) };
}
/** Boxes already on the page: other cards, and the greeting, search bar, bookmarks and dock. */
function taken(skip?: Element | null): number[][] {
  const sr = stage.getBoundingClientRect();
  return [...stage.querySelectorAll('.nw-slot, .part > *, #dockBox')].filter((el) => el !== skip && !skip?.contains(el)).map((el) => el.getBoundingClientRect())
    .filter((r) => r.width && r.height).map((r) => [r.left - sr.left, r.top - sr.top, r.right - sr.left, r.bottom - sr.top]);
}
const hits = (rects: number[][], x: number, y: number, cw: number, ch: number) => rects.some(([l, t, r, b]) => x < r + 8 && x + cw > l - 8 && y < b + 8 && y + ch > t - 8);
/** The first free spot, counted from the top right corner down each column. */
function findSpot(w: Widget): { a: string; gx: number; gy: number } {
  const { cw, ch, W, H, B } = spotOf(w), rects = taken(slotOf(w));
  for (let gx = 0; gx < 14; gx++)
    for (let gy = 0; gy < 10; gy++) {
      const x = W - EDGE - cw - gx * PITCH, y = TOP + gy * PITCH;
      if (x >= EDGE && y + ch <= H - B && !hits(rects, x, y, cw, ch)) return { a: 'tr', gx, gy };
    }
  return { a: 'tr', gx: 0, gy: 0 };
}

let ghost: HTMLElement | null = null;
function drag(e: PointerEvent, w: Widget, slot: HTMLElement): void {
  if (e.button !== 0 || narrow() || (e.target as Element).closest('input, textarea, button, a, label, select')) return;
  const sr = stage.getBoundingClientRect(), r = slot.getBoundingClientRect(), sx = e.clientX, sy = e.clientY, x0 = r.left - sr.left, y0 = r.top - sr.top;
  let moved = false, to: ReturnType<typeof snap> | null = null;
  const move = (ev: PointerEvent) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    if (!moved) {
      moved = true;
      slot.classList.add('moving');
      pop(null);
      ghost ??= mk('div', 'nw-ghost');
      box.append(ghost);
    }
    const { x, y, cw, ch } = spotOf(w, x0 + dx, y0 + dy);
    slot.style.left = x + 'px';
    slot.style.top = y + 'px';
    to = snap(w, x, y, ev.altKey);
    const g = spotOf({ ...w, ...to });
    Object.assign(ghost!.style, { left: g.x + 'px', top: g.y + 'px', width: cw + 'px', height: ch + 'px', borderRadius: getComputedStyle(slot).borderRadius });
  };
  const up = () => {
    slot.removeEventListener('pointermove', move);
    slot.removeEventListener('pointerup', up);
    slot.removeEventListener('pointercancel', up);
    slot.classList.remove('moving');
    ghost?.remove();
    if (!moved || !to) return;
    Object.assign(w, to);
    widgets.push(widgets.splice(widgets.indexOf(w), 1)[0]); // the card moved last sits on top
    box.append(slot);
    place(slot, w);
    slot.focus({ preventScroll: true });
    saveWidget(w);
    saveList();
  };
  try {
    slot.setPointerCapture(e.pointerId);
  } catch {}
  slot.addEventListener('pointermove', move);
  slot.addEventListener('pointerup', up);
  slot.addEventListener('pointercancel', up);
}
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
function keys(e: KeyboardEvent, w: Widget, slot: HTMLElement): void {
  if (e.target !== slot) return;
  if (e.key === 'Delete' || e.key === 'Backspace') return void (e.preventDefault(), removeWidget(w));
  if (e.key === 'Enter') return void (e.preventDefault(), pop(w));
  const a = ARROWS[e.key];
  if (!a || narrow()) return;
  e.preventDefault();
  e.stopPropagation();
  if (e.shiftKey) {
    const zs = WTYPES[w.type].z, z = zs[zs.indexOf(w.z) + (a[0] - a[1] > 0 ? 1 : -1)] as Shape | undefined;
    if (z) setLook(w, { z });
    return;
  }
  w.gx = Math.max(0, Math.round(w.gx) + (w.a[1] === 'l' ? a[0] : -a[0]));
  w.gy = Math.max(0, Math.round(w.gy) + (w.a[0] === 't' ? a[1] : -a[1]));
  place(slot, w);
  saveWidget(w, true);
}
addEventListener('resize', () => {
  pop(null);
  render();
});

/* ---------- Cards ---------- */
const DOTS = '<svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true"><circle cx="2" cy="6" r="1.2"/><circle cx="6" cy="6" r="1.2"/><circle cx="10" cy="6" r="1.2"/></svg>';
const X = '<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg>';
/** One card. Its look is all data attributes; the face draws what is inside. */
function card(w: Widget, c: Ctx = ctx): HTMLElement {
  const z = viewZ(w), el = mk('section', 'nw' + (['card', 'tint', 'pat'].includes(w.k) ? ' surface' : ''));
  Object.assign(el.dataset, { type: w.type, z, v: w.v, k: w.k });
  if (w.c) {
    el.dataset.c = '';
    el.style.setProperty('--wh', String(HUES[w.c - 1]));
  }
  if (w.k === 'photo' && pics) {
    const pic = pics[w.b] ?? pics.moon;
    el.style.setProperty('--pic', `url("${pic.src}")`);
    if (w.b !== 'own') el.style.setProperty('--pic-at', '100% 50%');
    el.toggleAttribute('data-lit', !!pic.lit);
  }
  if (w.k === 'pat') el.dataset.p = w.p;
  el.setAttribute('aria-label', `${WTYPES[w.type].name}, ${SIZES[z][0].toLowerCase()}`);
  FACES[w.type]?.draw(el, w, c);
  return el;
}
function slotFor(w: Widget): HTMLElement {
  const name = WTYPES[w.type].name, slot = mk('div', 'nw-slot');
  slot.dataset.id = w.id;
  slot.dataset.z = viewZ(w);
  slot.tabIndex = 0;
  slot.setAttribute('role', 'group');
  slot.setAttribute('aria-label', `${name}. Drag to move it. Arrow keys move it, Shift with an arrow changes its size, Enter opens its options, Delete removes it.`);
  const more = btn('nw-more surface', '', () => pop(popFor === w ? null : w), `${name} options`);
  more.innerHTML = DOTS;
  more.title = 'Size, design and style';
  slot.append(card(w), more);
  slot.addEventListener('pointerdown', (e) => drag(e, w, slot));
  slot.addEventListener('keydown', (e) => keys(e, w, slot));
  slot.addEventListener('paste', (e) => {
    const f = FACES[w.type];
    if (!f?.paste || (e.target as Element).closest('input, textarea') || !f.paste(w, e.clipboardData?.getData('text') ?? '')) return;
    e.preventDefault();
    e.stopPropagation();
    saveWidget(w);
    redraw(w);
  });
  place(slot, w);
  return slot;
}
let timeTick: ReturnType<typeof setTimeout> | undefined;
/** Clocks and dates redraw once a minute, and only while the tab is in view. */
function minute(): void {
  clearTimeout(timeTick);
  if (document.hidden || !shown().some((w) => FACES[w.type]?.tick)) return;
  timeTick = setTimeout(() => {
    shown().filter((w) => FACES[w.type]?.tick).forEach((w) => redraw(w));
    minute();
  }, 60000 - (Date.now() % 60000) + 50);
}
function render(): void {
  box.replaceChildren(...shown().map(slotFor));
  shown().forEach((w) => FACES[w.type]?.wake?.(ctx));
  minute();
}
/* Pages: only the page on screen has its cards built. Leaving a page stops its cards' timers. */
app.onPage = () => {
  pop(null);
  widgets.filter((w) => !here(w)).forEach((w) => FACES[w.type]?.stop?.());
  render();
  saveCounts();
};
/** The first extra page: the cards so far belong to the first page. Deleting a page: its cards go, and come back on Undo. */
app.pageCards = (n, drop) => {
  if (!drop) widgets.forEach((w) => w.pg === undefined && (w.pg = n, saveWidget(w)));
  const gone = drop ? widgets.filter((w) => w.pg === n) : [];
  widgets = widgets.filter((w) => !gone.includes(w));
  gone.forEach((w) => FACES[w.type]?.removed?.(w));
  saveList();
  return () => {
    for (const w of gone) if (fits(w, widgets)) {
      widgets.push(w);
      FACES[w.type]?.restored?.(w);
      saveWidget(w);
    }
    saveList();
    app.onPage();
  };
};
/** Draws one card again and keeps the keyboard focus where it was, or moves it to the nth match of sel. */
function redraw(w: Widget, sel?: string, i = 0): void {
  const slot = slotOf(w), old = slot?.querySelector('.nw');
  if (!slot || !old) return;
  const ctl = 'input, textarea, button, a', act = document.activeElement, at = old.contains(act) ? [...old.querySelectorAll(ctl)].indexOf(act!) : -1;
  const next = card(w);
  old.replaceWith(next);
  const f = sel ? next.querySelectorAll<HTMLElement>(sel)[i] : at >= 0 ? next.querySelectorAll<HTMLElement>(ctl)[at] : null;
  f?.focus({ preventScroll: true });
}
const ctx: Ctx = {
  save: saveWidget,
  redraw,
  edit: (w) => (pop(w, true), popEl.querySelector<HTMLElement>('.nw-edit')),
  close: (w) => {
    pop(null);
    slotOf(w)?.focus();
  },
  card: (w) => slotOf(w)?.querySelector('.nw') ?? null,
  all: () => widgets,
  toast: (text, fn) => showToast(text, fn),
};

/* ---------- Options: size, design, style, color ---------- */
const popEl = mk('div', 'nw-pop surface');
popEl.id = 'nwPop';
popEl.hidden = true;
popEl.setAttribute('role', 'dialog');
stage.append(popEl);
let popFor: Widget | null = null;
export function seg(name: string, label: string, choices: string[][], value: string, onPick: (v: string) => void): HTMLElement {
  const s = mk('div', 'seg');
  s.setAttribute('role', 'radiogroup');
  s.setAttribute('aria-label', label);
  for (const [val, text, title] of choices) {
    const r = Object.assign(mk('input'), { type: 'radio', name, id: `${name}-${val}`, value: val, checked: val === value });
    r.addEventListener('change', () => onPick(val));
    const l = mk('label', '', text);
    l.htmlFor = r.id;
    if (title) l.title = title;
    s.append(r, l);
  }
  return s;
}
export function swatches(label: string, list: string[][], value: string, paint: (b: HTMLElement, v: string) => void, onPick: (v: string) => void): HTMLElement {
  const s = mk('div', 'nw-picks');
  s.setAttribute('role', 'group');
  s.setAttribute('aria-label', label);
  for (const [val, name] of list) {
    const b = btn('nw-pick', '', () => onPick(val), name);
    b.title = name;
    b.setAttribute('aria-pressed', String(val === value));
    paint(b, val);
    s.append(b);
  }
  return s;
}
/** Your own photo for the Photo style: made small (720 px on the long side) and measured, so a bright one gets a darker shade. */
function ownPic(file: File, done: () => void): void {
  const url = URL.createObjectURL(file), img = new Image();
  img.onload = () => {
    const k = Math.min(1, 720 / Math.max(img.naturalWidth, img.naturalHeight)), c = mk('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * k));
    c.height = Math.max(1, Math.round(img.naturalHeight * k));
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(url);
    const t = mk('canvas');
    t.width = t.height = 8;
    const tx = t.getContext('2d')!;
    tx.drawImage(c, 0, 0, 8, 8);
    const px = tx.getImageData(0, 0, 8, 8).data;
    let lum = 0;
    for (let i = 0; i < px.length; i += 4) lum += 0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2];
    let src = c.toDataURL('image/webp', 0.72);
    if (!src.startsWith('data:image/webp')) src = c.toDataURL('image/jpeg', 0.8);
    pics!.own = { src, lit: lum / 64 > 150 };
    try {
      localStorage.setItem(OWN_PIC, JSON.stringify(pics!.own));
    } catch {}
    done();
  };
  img.onerror = () => URL.revokeObjectURL(url);
  img.src = url;
}
/** Change a card's shape, design, style or color. A bigger shape is refused when the page has no room for it. */
function setLook(w: Widget, patch: Partial<Widget>): boolean {
  if ((patch.z || 'pg' in patch) && !fits({ ...w, ...patch }, widgets.filter((o) => o !== w))) {
    say(`That size does not fit. The page holds ${ROOM} small squares of widgets.`);
    return false;
  }
  Object.assign(w, patch);
  if (patch.z && !narrow()) {
    const { x, y, cw, ch } = spotOf(w);
    if (hits(taken(slotOf(w)), x, y, cw, ch)) Object.assign(w, findSpot(w));
  }
  saveWidget(w);
  saveCounts();
  const old = slotOf(w), had = !!old && document.activeElement === old, next = slotFor(w);
  old?.replaceWith(next);
  if (had) next.focus();
  return true;
}
function say(text: string): void {
  const n = popEl.querySelector('.nw-say');
  if (n) n.textContent = text;
}
function seat(w: Widget): void {
  const sl = slotOf(w);
  if (!sl) return;
  const sr = stage.getBoundingClientRect(), r = sl.getBoundingClientRect(), ph = popEl.offsetHeight, pw = popEl.offsetWidth;
  let top = r.bottom - sr.top + 10;
  if (top + ph > stage.clientHeight - 12) top = r.top - sr.top - ph - 10;
  popEl.style.left = clamp(r.left - sr.left, 12, Math.max(12, stage.clientWidth - pw - 12)) + 'px';
  popEl.style.top = Math.max(12, top) + 'px';
}
/** Opens a card's options beside it, or its edit page, or closes them (null). */
function pop(w: Widget | null, editing = false): void {
  popFor = w;
  popEl.hidden = !w;
  if (!w) return popEl.replaceChildren();
  const T = WTYPES[w.type], f = FACES[w.type], grp = (label: string, el: HTMLElement) => mk('div', 'group', mk('div', 'group-label', label), el);
  const again = (focus?: string) => {
    pop(w, editing);
    if (focus) popEl.querySelector<HTMLElement>(focus)?.focus();
  };
  const close = btn('icon-btn', '', () => {
    pop(null);
    slotOf(w)?.focus();
  }, 'Close options');
  close.innerHTML = X;
  const kids: (HTMLElement | false)[] = [mk('div', 'nw-pop-head', mk('b', '', T.name), close)];
  if (editing && f?.edit) {
    const page = mk('div', 'nw-edit');
    f.edit(page, w, ctx);
    kids.push(page);
  } else {
    if (f?.edit) kids.push(btn('w-btn2', 'Edit', () => pop(w, true)));
    kids.push(
      grp('Size', seg('nwp-z', 'Size', [...T.z].map((z) => [z, { c: 'Circle', p: 'Pill', s: 'S', m: 'M', l: 'L', x: 'XL' }[z]!, SIZES[z as Shape][0]]), w.z, (z) => setLook(w, { z: z as Shape }) ? (again('#nwp-z-' + z), seat(w)) : say(`That size does not fit. The page holds ${ROOM} small squares of widgets.`))),
      grp('Design', seg('nwp-v', 'Design', T.v, w.v, (v) => (setLook(w, { v }), seat(w)))),
      grp('Style', seg('nwp-k', 'Style', STYLES, w.k, async (k) => {
        if (k === 'photo') await loadPics();
        setLook(w, { k });
        again('#nwp-k-' + k);
        seat(w);
      })),
    );
    // With two or more pages, a card lives on one page or on every page.
    if (app.pages.length > 1)
      kids.push(grp('Page', seg('nwp-pg', 'Page', [...app.pages.map((p) => [String(p.n), app.sets[p.n].name]), ['a', 'Every page']], w.pg === undefined ? 'a' : String(w.pg), (v) => {
        if (!setLook(w, { pg: v === 'a' ? undefined : +v })) return say('That page has no room for this card.');
        if (here(w)) again('#nwp-pg-' + v);
        else app.onPage();
      })));
    if (w.k === 'photo' && pics) {
      const list = [...PICS, ...(pics.own ? [['own', 'Your photo']] : [])];
      const s = swatches('Photo', list, w.b, (b, v) => (b.style.backgroundImage = `url("${pics![v].src}")`), (b) => (setLook(w, { b }), again()));
      const up = mk('label', 'nw-pick nw-up'), file = Object.assign(mk('input'), { type: 'file', accept: 'image/*' });
      up.title = 'Use a photo from this computer';
      up.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>';
      file.setAttribute('aria-label', up.title);
      file.addEventListener('change', () => file.files?.[0] && ownPic(file.files[0], () => (setLook(w, { b: 'own' }), again())));
      up.append(file);
      s.append(up);
      kids.push(grp('Photo', s));
    }
    if (w.k === 'pat') kids.push(grp('Pattern', swatches('Pattern', PATS, w.p, (b, v) => (b.dataset.p = v), (p) => (setLook(w, { p }), again()))));
    const colors = swatches('Color', [['0', 'Automatic: the page accent color'], ...HUES.map((_, i) => [String(i + 1), `Color ${i + 1}`])], String(w.c), (b, v) => {
      b.className = 'nw-cdot' + (v === '0' ? ' auto' : '');
      if (v === '0') b.textContent = 'A';
      else b.style.setProperty('--dh', String(HUES[+v - 1]));
    }, (c) => (setLook(w, { c: +c }), again()));
    colors.className = 'nw-colors';
    kids.push(grp('Color', colors), mk('p', 'nw-say nw-s'), btn('w-link danger', 'Remove from the page', () => removeWidget(w)));
  }
  popEl.replaceChildren(...(kids.filter(Boolean) as HTMLElement[]));
  seat(w);
  popEl.querySelector<HTMLElement>(editing ? 'input, textarea, button:not(.icon-btn)' : 'input:checked')?.focus({ preventScroll: true });
}
document.addEventListener('pointerdown', (e) => {
  const t = e.target as Element;
  if (popFor && !popEl.contains(t) && !t.closest?.('.nw-more')) pop(null);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !popFor) return;
  const sl = slotOf(popFor);
  pop(null);
  sl?.focus();
  e.stopPropagation();
}, true);

/* ---------- Adding and removing ---------- */
/** Why a widget of this type and shape cannot be added, or an empty string. */
export function cannotAdd(type: WType, z: Shape): string {
  if (fits({ type, z, pg: newPg() }, widgets)) return '';
  if ((type === 'links' || type === 'read' ? widgets : shown()).filter((w) => w.type === type).length >= WTYPES[type].max) return WTYPES[type].max === 1 ? 'There is one on the page already.' : `Up to ${WTYPES[type].max} on the page.`;
  return 'The page has no room for this size. Remove a widget first.';
}
export const roomUsed = () => used();
/** A card for the gallery, drawn by the widget's own face with its own context. */
export const preview = (w: Widget, c: Ctx) => card(w, c);
export const picSrc = (b: string) => pics?.[b]?.src ?? '';
export const hasOwnPic = () => !!pics?.own;
export { ownPic };
export const gallery = (type?: WType) => import('./gallery').then((g) => g.open(type));
export async function addWidget(type: WType, z = firstShape(type), look: Partial<Widget> = {}): Promise<void> {
  const T = WTYPES[type];
  if (cannotAdd(type, z)) return;
  // Chrome asks for the permission now, while the click still counts, and only then is the widget added.
  if (PERMS[type] && !(await chrome.permissions.request({ permissions: PERMS[type] }).catch(() => false))) return;
  await faces([type]);
  if (look.k === 'photo') await loadPics();
  const w: Widget = { id: uid(), type, z, v: T.v[0][0], k: type === 'note' ? 'tint' : 'card', c: type === 'note' ? 3 : 0, b: 'moon', p: 'waves', a: 'tr', gx: 0, gy: 0, ...look, d: FACES[type]!.clean({}) };
  if (newPg() !== undefined) w.pg = newPg();
  FACES[type]!.added?.(w);
  widgets.push(w);
  Object.assign(w, findSpot(w));
  saveWidget(w);
  saveList();
  render();
  const slot = slotOf(w);
  (slot?.querySelector<HTMLElement>('input, textarea') ?? slot)?.focus();
}

let onUndo: (() => void) | null = null;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const toast = mk('div', 'toast surface', mk('span'));
toast.hidden = true;
toast.setAttribute('role', 'status');
const undo = btn('w-btn2', 'Undo', () => {
  const fn = onUndo;
  hideToast();
  fn?.();
});
toast.append(undo);
stage.append(toast);
function hideToast(): void {
  toast.hidden = true;
  onUndo = null;
}
function showToast(text: string, fn: () => void): void {
  onUndo = fn;
  toast.firstChild!.textContent = text;
  toast.hidden = false;
  undo.focus();
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, 7000);
}
function removeWidget(w: Widget): void {
  const i = widgets.indexOf(w);
  if (i < 0) return;
  widgets.splice(i, 1);
  pop(null);
  FACES[w.type]?.removed?.(w);
  saveList();
  render();
  showToast(`Removed ${WTYPES[w.type].name}.`, () => {
    if (!fits(w, widgets)) return;
    widgets.splice(i, 0, w);
    FACES[w.type]?.restored?.(w);
    saveWidget(w);
    saveList();
    render();
    slotOf(w)?.focus();
  });
}

/** Tidy up: every card moves to the first free spot from the top right, in order. */
export function tidy(): void {
  shown().forEach((w) => Object.assign(w, { a: 'tr', gx: 99, gy: 99 }));
  render();
  for (const w of shown()) {
    Object.assign(w, findSpot(w));
    const sl = slotOf(w);
    if (sl) place(sl, w);
    saveWidget(w);
  }
}
/** Cards carried over from before 0.10, or added elsewhere without a corner, find a free spot once. */
function settle(moved: Set<string>): void {
  const list = shown().filter((w) => moved.has(w.id));
  if (!list.length || narrow()) return;
  list.forEach((w) => slotOf(w)?.remove());
  for (const w of list) {
    Object.assign(w, findSpot(w));
    box.append(slotFor(w));
    saveWidget(w);
  }
  saveList();
}

/* ---------- Loading and syncing ---------- */
/** Storage keys a widget keeps outside its own item, such as Project links' projects. Returns the types that changed. */
/** Faces can share one take (Calendar and Birthdays and events share the events), so each runs once. */
function takeAll(data: Record<string, unknown>): WType[] {
  const ran = new Map<unknown, boolean>();
  return (Object.keys(FACES) as WType[]).filter((t) => {
    const f = FACES[t]!.take;
    if (f && !ran.has(f)) ran.set(f, f(data));
    return !!ran.get(f);
  });
}
const idsOf = () => (Array.isArray(remote.wl) ? (remote.wl as unknown[]) : []);
const typesIn = (list: unknown[]) => list.map((w) => (w as { type?: string } | null)?.type ?? '');
async function fromStore(moved?: Set<string>): Promise<Widget[]> {
  const list = idsOf().map((id) => remote['w_' + id]);
  await faces(typesIn(list));
  if (list.some((w) => (w as { k?: string } | null)?.k === 'photo')) await loadPics();
  return readWidgets(list, moved);
}
export async function start(all: Record<string, unknown>): Promise<void> {
  remote = { ...all };
  const moved = new Set<string>();
  widgets = await fromStore(moved);
  takeAll(all);
  savedIds = widgets.map((w) => w.id);
  saveCounts();
  render();
  settle(moved);
}
/** A change from another tab or device. A card someone is typing in here is left alone. */
export async function takeRemote(data: Record<string, unknown>): Promise<void> {
  Object.assign(remote, data);
  const moved = new Set<string>();
  const next = await fromStore(moved);
  const took = takeAll(data);
  if (stable(next) === stable(widgets)) {
    // Redrawn unless someone is typing in it; redraw keeps the keyboard focus on the same control.
    const typing = document.activeElement?.matches('input, textarea') ? document.activeElement : null;
    widgets.filter((w) => took.includes(w.type) && !slotOf(w)?.contains(typing)).forEach((w) => redraw(w));
    return;
  }
  const busy = widgets.find((w) => slotOf(w)?.contains(document.activeElement) && document.activeElement?.matches('input, textarea'));
  widgets = next.map((w) => (busy && w.id === busy.id ? busy : w));
  savedIds = widgets.map((w) => w.id);
  saveCounts();
  if (busy) {
    for (const w of shown()) if (w !== busy) { const s = slotOf(w); if (s) s.replaceWith(slotFor(w)); else box.append(slotFor(w)); }
    box.querySelectorAll<HTMLElement>('.nw-slot').forEach((s) => !shown().some((w) => w.id === s.dataset.id) && s.remove());
  } else render();
  settle(moved);
}
/** Replaces every widget, from an imported backup. */
export async function replaceAll(list: unknown): Promise<void> {
  widgets.forEach((w) => FACES[w.type]?.removed?.(w));
  const raw = Array.isArray(list) ? list : [];
  await faces(typesIn(raw));
  if (raw.some((w) => (w as { k?: string } | null)?.k === 'photo')) await loadPics();
  const moved = new Set<string>();
  widgets = readWidgets(raw, moved);
  widgets.forEach((w) => {
    FACES[w.type]?.added?.(w);
    saveWidget(w);
  });
  saveList();
  render();
  settle(moved);
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) return void widgets.forEach((w) => FACES[w.type]?.stop?.());
  // A new day may have started: draw again every card nobody is typing in.
  shown().forEach((w) => !slotOf(w)?.contains(document.activeElement) && redraw(w));
  shown().forEach((w) => FACES[w.type]?.wake?.(ctx));
  minute();
});
