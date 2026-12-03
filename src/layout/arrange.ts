// Arrange the page: move, resize and hide the greeting, the search bar and the bookmarks. Loads only when
// Arrange the page is opened. Placing itself is CSS (see core/layout.ts), so a normal new tab never loads this.
import './arrange.css';
import { $, app, setSettings, stage } from '../app';
import { cleanLayout, LAYOUTS, LAY_CACHE, PARTS, placeParts, WIDTHS, type Layout, type Part } from '../core/layout';
import { loadCached } from '../core/paint';
import { CHOICES } from '../core/settings';
import { cache, put } from '../core/store';
import { loadPanel } from '../lazy';

const NAME: Record<Part, string> = { greet: 'Greeting', search: 'Search bar', bm: 'Bookmarks' };
const ON = { greet: 'greet', search: 'search', bm: 'bookmarks' } as const;
const CARD = { greet: 'cardGreet', bm: 'cardBm' } as const;
const EL = (k: Part) => $({ greet: 'partGreet', search: 'partSearch', bm: 'partBm' }[k]);
const ICON = (d: string, n = 12) => `<svg width="${n}" height="${n}" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true">${d}</svg>`;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const narrow = () => innerWidth <= 760;

stage.insertAdjacentHTML(
  'beforeend',
  '<div class="arr-guide" id="arrGuide" hidden></div><div class="arr-bar surface" id="arrBar" role="toolbar" aria-label="Arrange the page" hidden>' +
    '<div class="seg" id="arrSeg" role="radiogroup" aria-label="Page layout">' +
    CHOICES.layout.map(([v, l]) => `<input type="radio" name="arrLay" id="arr-${v}" value="${v}"><label for="arr-${v}">${l}</label>`).join('') +
    '</div><span class="arr-hint" id="arrHint"></span><span class="arr-back" id="arrBack"></span><button class="reset primary" id="arrDone" type="button">Done</button></div>',
);
for (const k of PARTS) {
  const card = k in CARD ? `<button type="button" data-act="card" aria-label="Show as a card" title="Show as a card">${ICON('<rect x="1.5" y="2.5" width="9" height="7" rx="2"/>')}</button>` : '';
  EL(k).insertAdjacentHTML(
    'beforeend',
    `<div class="part-ov" tabindex="0" role="group" aria-label="${NAME[k]}. Arrow keys move it, Shift with left or right resizes it, Delete hides it.">` +
      `<div class="part-tools"><span>${NAME[k]}</span>${card}<button type="button" data-act="hide" aria-label="Hide ${NAME[k].toLowerCase()}" title="Hide">${ICON('<path d="m3 3 6 6M9 3 3 9"/>', 10)}</button></div>` +
      '<button type="button" class="part-size" tabindex="-1" aria-hidden="true"></button></div>',
  );
}

/* ---------- Geometry. The column can be zoomed by Page size, so sizes are read from the page. ---------- */
const stack = document.querySelector<HTMLElement>('.stack')!;
const zoom = () => parseFloat(getComputedStyle(stack).zoom) || 1;
/** How far a part can travel across and down, in screen px, and where its room starts. */
function room(k: Part) {
  const z = zoom(), box = stack.parentElement!.getBoundingClientRect(), r = EL(k).getBoundingClientRect(), cs = getComputedStyle(stack);
  const top = parseFloat(cs.getPropertyValue('--top')) * z, bot = parseFloat(cs.getPropertyValue('--bot')) * z;
  return { z, r, box, left: box.left + 16 * z, top: box.top + top, sx: box.width - 32 * z - r.width, sy: box.height - top - bot - r.height };
}
const frac = (at: number, from: number, span: number) => (span > 0 ? clamp((at - from) / span) : 0.5);

let lay: Layout = loadCached(LAY_CACHE, cleanLayout);
const save = () => {
  lay = cleanLayout(lay);
  cache(LAY_CACHE, lay);
  put('layout', lay);
};
/** The first move turns the layout on screen into a custom one, with every part where it is now. */
function toFree(): void {
  const s = app.s;
  if (s.layout === 'free') return;
  if (s.layout !== 'col') lay = structuredClone(LAYOUTS[s.layout]);
  else
    for (const k of PARTS) {
      const g = room(k);
      if (!g.r.width) continue;
      lay[k] = { x: frac(g.r.left, g.left, g.sx), y: frac(g.r.top, g.top, g.sy), w: WIDTHS[k][1] ? clamp(Math.round(g.r.width / g.z), ...WIDTHS[k]) : 0 };
    }
  save();
  setSettings({ layout: 'free' });
}
function resize(k: Part, g: ReturnType<typeof room>, size0: number, dx: number): void {
  if (k === 'greet') {
    stage.style.setProperty('--greet-scale', String(clamp(Math.round((size0 * (g.r.width + dx)) / g.r.width / 5) * 5, 60, 200) / 100));
    return;
  }
  const [lo, hi] = WIDTHS[k], w = clamp(Math.round((g.r.width + dx) / g.z), lo, Math.min(hi, g.box.width / g.z - 32));
  // Resizing from the right keeps the left edge where it is.
  lay[k] = { ...lay[k], w, x: frac(g.r.left, g.left, g.sx + g.r.width - w * g.z) };
  placeParts(stage, lay);
}
const endSize = () => {
  const v = Math.round(parseFloat(stage.style.getPropertyValue('--greet-scale')) * 100);
  if (v && v !== app.s.greetSize) setSettings({ greetSize: v });
};

for (const k of PARTS) {
  const ov = EL(k).querySelector<HTMLElement>('.part-ov')!;
  const drag = (e: PointerEvent, size: boolean) => {
    if (e.button !== 0 || narrow() || (!size && (e.target as Element).closest('button'))) return;
    e.preventDefault();
    e.stopPropagation();
    toFree();
    const g = room(k), x0 = lay[k].x, y0 = lay[k].y, sx = e.clientX, sy = e.clientY, size0 = app.s.greetSize, h = e.currentTarget as HTMLElement;
    EL(k).classList.add('moving');
    h.setPointerCapture(e.pointerId);
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (size) return resize(k, g, size0, dx);
      let x = x0 + (g.sx > 0 ? dx / g.sx : 0);
      // Snap to the middle of the page, with a guide line.
      const snap = Math.abs(x - 0.5) * g.sx < 9;
      if (snap) x = 0.5;
      $('arrGuide').hidden = !snap;
      lay[k] = { ...lay[k], x: clamp(x), y: clamp(y0 + (g.sy > 0 ? dy / g.sy : 0)) };
      placeParts(stage, lay);
    };
    const up = () => {
      h.removeEventListener('pointermove', move);
      h.removeEventListener('pointerup', up);
      h.removeEventListener('pointercancel', up);
      EL(k).classList.remove('moving');
      $('arrGuide').hidden = true;
      save();
      if (size) endSize();
      app.apply();
    };
    h.addEventListener('pointermove', move);
    h.addEventListener('pointerup', up);
    h.addEventListener('pointercancel', up);
  };
  ov.addEventListener('pointerdown', (e) => drag(e, false));
  ov.querySelector<HTMLElement>('.part-size')!.addEventListener('pointerdown', (e) => drag(e, true));
  ov.addEventListener('keydown', (e) => {
    if (e.target !== ov) return;
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      setSettings({ [ON[k]]: false });
      $('arrDone').focus();
      return;
    }
    const a = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, number[]>)[e.key];
    if (!a || narrow()) return;
    e.preventDefault();
    e.stopPropagation();
    toFree();
    const g = room(k), step = (e.altKey ? 2 : 12) * g.z;
    if (e.shiftKey) {
      if (!a[0]) return;
      resize(k, g, app.s.greetSize, a[0] * step * 2);
      endSize();
    } else {
      lay[k] = { ...lay[k], x: frac(g.r.left + a[0] * step, g.left, g.sx), y: frac(g.r.top + a[1] * step, g.top, g.sy) };
      placeParts(stage, lay);
    }
    save();
  });
  ov.querySelector('.part-tools')!.addEventListener('click', (e) => {
    const act = (e.target as Element).closest('button')?.dataset.act;
    if (act === 'hide') setSettings({ [ON[k]]: false });
    else if (act === 'card' && k !== 'search') setSettings({ [CARD[k]]: !app.s[CARD[k]] });
  });
}

/* ---------- The bar at the top: layouts, parts to bring back, Done ---------- */
$('arrSeg').addEventListener('change', (e) => {
  const v = (e.target as HTMLInputElement).value as (typeof CHOICES.layout)[number][0];
  if (v === 'free') save();
  setSettings({ layout: v });
});
function sync(): void {
  const s = app.s;
  document.querySelectorAll<HTMLInputElement>('#arrSeg input').forEach((r) => (r.checked = r.value === s.layout));
  $('arrHint').textContent = narrow() ? 'Widen the window to move parts. A narrow window keeps the column.' : 'Drag a part to move it. Pull its right edge to resize it.';
  $('arrBack').replaceChildren(
    ...PARTS.filter((k) => !s[ON[k]]).map((k) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'reset', textContent: '+ ' + NAME[k] });
      b.addEventListener('click', () => setSettings({ [ON[k]]: true }));
      return b;
    }),
  );
  for (const k of PARTS) {
    const c = EL(k).querySelector('[data-act="card"]');
    if (c && k !== 'search') c.setAttribute('aria-pressed', String(s[CARD[k]]));
  }
  if (s.layout === 'free') lay = loadCached(LAY_CACHE, cleanLayout);
}
app.listeners.add(sync);

/** Opens or closes arrange mode. The settings panel closes while you arrange. */
export function arrange(on: boolean): void {
  if (on) {
    void loadPanel().then((m) => m.togglePanel(false));
    stage.dataset.arrange = '';
    sync();
  } else delete stage.dataset.arrange;
  $('arrBar').hidden = !on;
  $('arrGuide').hidden = true;
  if (on) $('arrDone').focus({ preventScroll: true });
  else $('gear').focus();
}
$('arrDone').addEventListener('click', () => arrange(false));
$('gear').addEventListener('click', () => 'arrange' in stage.dataset && arrange(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && 'arrange' in stage.dataset) arrange(false);
});
