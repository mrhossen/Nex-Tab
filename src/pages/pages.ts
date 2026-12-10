// The page bar: a thin rail on the left (or right) edge with one mark per page. Click a mark, scroll, or use
// PageUp and PageDown, the arrow keys, Home, End or Alt+1 to 6. Right-click a mark to rename, move or delete it.
// Loads only when there are two or more pages, and for Add a page.
import './pages.css';
import { $, app, BASE_CACHE, cacheOpen, isField, listOf, node, savePages, saveList, saveSet, showPage, stage } from '../app';
import { MAX_BOOKMARKS, SET_NAMES } from '../core/bookmarks';
import { MAX_PAGES, type Page } from '../core/pages';
import { cache, put } from '../core/store';

/** Icon names, in the order new pages take them. Their drawings load only with Icons on. */
export const ICONS = ['home', 'work', 'focus', 'reading', 'code', 'music', 'shopping', 'star', 'heart', 'travel', 'photos', 'games', 'money', 'coffee', 'nature', 'mail'];
let draw: ((name: string) => string) | null = null;

stage.insertAdjacentHTML('beforeend', '<nav class="pg-zone" id="pageRail" aria-label="Pages" hidden><div class="pg-rail surface" id="pgRail"></div></nav><div class="pg-menu surface" id="pgMenu" role="menu" hidden></div><div class="pg-toast surface" id="pgToast" role="status" hidden><span></span><button type="button">Undo</button></div>');
const zone = $('pageRail'), rail = $('pgRail'), menu = $('pgMenu'), toast = $('pgToast');
const nameOf = (p: Page) => app.sets[p.n].name;
/** Where the page on screen is in the list, or the page a move is on its way to. */
const idx = () => app.pages.findIndex((p) => p.n === (pend < 0 ? app.s.set : pend));
const small = matchMedia('(max-width: 760px), (max-height: 420px)');

/* ---------- Drawing ---------- */
let built = '';
export function render(): void {
  const s = app.s, many = app.pages.length > 1;
  zone.hidden = !many;
  stage.toggleAttribute('data-pages', many);
  stage.dataset.pgSide = s.pgSide;
  stage.toggleAttribute('data-pg-hide', s.pgHide);
  const marks = small.matches ? 'dots' : s.pgMarks;
  if (marks === 'icon' && !draw) void import('./pgicons').then((m) => ((draw = m.icon), render()));
  rail.dataset.marks = marks;
  rail.classList.toggle('surface', s.pgBack === 'card' && !small.matches);
  const key = JSON.stringify([app.pages, app.sets.map((x) => x.name), marks, !!draw, s.set]);
  if (key !== built) {
    built = key;
    const had = rail.contains(document.activeElement);
    rail.replaceChildren(
      ...app.pages.map((p, i) => {
        const b = node('button', { type: 'button', className: 'pg-mark' });
        const on = p.n === s.set;
        b.dataset.n = String(p.n);
        b.dataset.name = nameOf(p);
        b.tabIndex = on ? 0 : -1;
        b.setAttribute('aria-label', `${nameOf(p)}, page ${i + 1} of ${app.pages.length}`);
        if (on) b.setAttribute('aria-current', 'page');
        const ic = node('i');
        if (marks === 'num') ic.textContent = String(i + 1);
        else if (marks === 'let') ic.textContent = (Array.from(nameOf(p).trim())[0] || '?').toUpperCase();
        else if (marks === 'icon' && draw) ic.innerHTML = draw(p.ic || ICONS[p.n]);
        b.append(ic);
        return b;
      }),
    );
    if (app.pages.length < MAX_PAGES) {
      const add = node('button', { type: 'button', className: 'pg-mark pg-add', innerHTML: '<i><svg viewBox="0 0 18 18" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 4v10M4 9h10"/></svg></i>' });
      add.tabIndex = -1;
      add.dataset.name = 'Add a page';
      add.setAttribute('aria-label', 'Add a page');
      rail.append(add);
    }
    if (had) rail.querySelector<HTMLElement>('[aria-current]')?.focus();
    list();
  }
}
small.addEventListener('change', render);

/* ---------- Switching ---------- */
// The page slides: the one on screen leaves toward the edge it came from, and the next follows it in. Only its place
// moves, so glass keeps its blur. A move still running ends at once when the next starts. No slide with reduced motion.
let pend = -1, turning: ReturnType<typeof setTimeout> | undefined;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function turn(n: number): void {
  clearTimeout(turning);
  if (pend >= 0) showPage(pend);
  pend = -1;
  const i = idx(), j = app.pages.findIndex((p) => p.n === n), d = j > i ? 'd' : 'u';
  if (calm.matches || j < 0 || j === i) {
    delete stage.dataset.turn;
    return showPage(n);
  }
  pend = n;
  stage.dataset.turn = d + 'o';
  turning = setTimeout(() => {
    pend = -1;
    showPage(n);
    stage.dataset.turn = d;
    turning = setTimeout(() => delete stage.dataset.turn, 300);
  }, 140);
}
const go = (i: number) => turn(app.pages[Math.max(0, Math.min(i, app.pages.length - 1))].n);
rail.addEventListener('click', (e) => {
  const m = (e.target as Element).closest<HTMLElement>('.pg-mark');
  if (!m) return;
  if (m.classList.contains('pg-add')) add();
  else turn(Number(m.dataset.n));
});
/** Keys that change page work outside fields, forms, open settings, widget cards and Arrange the page. */
const busy = (t: EventTarget | null) =>
  isField(t) || !!document.querySelector('dialog[open], .panel.open') || stage.hasAttribute('data-arrange') || !menu.hidden ||
  (t instanceof Element && !!t.closest('.nw-slot, .nw-pop, .tile-wrap'));
document.addEventListener('keydown', (e) => {
  if (app.pages.length < 2 || e.metaKey || e.ctrlKey || e.shiftKey || busy(e.target)) return;
  const i = idx(), k = e.key, onMark = (e.target as Element).closest?.('.pg-mark[data-n]');
  if (e.altKey) {
    // Alt+1 to 6 jumps to a page; on a mark, Alt with Up or Down moves that page.
    const d = /^Digit([1-6])$/.exec(e.code);
    if (d) go(+d[1] - 1);
    else if (onMark && (k === 'ArrowUp' || k === 'ArrowDown')) move(i, k === 'ArrowUp' ? -1 : 1);
    else return;
  } else if (k === 'PageDown' || k === 'ArrowDown' || k === 'ArrowRight') go((i + 1) % app.pages.length);
  else if (k === 'PageUp' || k === 'ArrowUp' || k === 'ArrowLeft') go((i - 1 + app.pages.length) % app.pages.length);
  else if (k === 'Home') go(0);
  else if (k === 'End') go(app.pages.length - 1);
  else return;
  e.preventDefault();
});
// Scroll: one page per gesture. The page changes after about 60 px, then scrolling waits 0.4 s.
let acc = 0, lock = 0, quiet: ReturnType<typeof setTimeout> | undefined;
stage.addEventListener('wheel', (e) => {
  if (app.pages.length < 2 || !app.s.pgScroll || e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || (e.target as Element).closest('.nw-slot, .nw-pop, .panel, dialog, .pg-menu')) return;
  clearTimeout(quiet);
  quiet = setTimeout(() => (acc = 0), 160);
  if (Date.now() < lock) return;
  acc += e.deltaY * (e.deltaMode ? 20 : 1);
  if (Math.abs(acc) < 60) return;
  const to = idx() + Math.sign(acc);
  acc = 0;
  lock = Date.now() + 400;
  if (to >= 0 && to < app.pages.length) go(to);
}, { passive: true });
// Hide until near: the rail shows when the pointer comes within 64 px of its edge.
stage.addEventListener('pointermove', (e) => {
  if (!app.s.pgHide) return;
  const r = stage.getBoundingClientRect();
  stage.toggleAttribute('data-pg-near', (app.s.pgSide === 'right' ? r.right - e.clientX : e.clientX - r.left) < 64);
});
// Drop a bookmark tile on a mark to move it to that page.
rail.addEventListener('dragover', (e) => {
  const m = (e.target as Element).closest<HTMLElement>('.pg-mark[data-n]');
  rail.querySelectorAll('.drop').forEach((x) => x !== m && x.classList.remove('drop'));
  if (!m || !app.drag) return;
  e.preventDefault();
  m.classList.add('drop');
});
rail.addEventListener('drop', (e) => {
  const m = (e.target as Element).closest<HTMLElement>('.pg-mark[data-n]'), d = app.drag, n = Number(m?.dataset.n);
  m?.classList.remove('drop');
  if (!m || !d || (d.w === 'grid' && n === app.s.set)) return;
  e.preventDefault();
  const to = app.sets[n].items;
  if (to.length >= MAX_BOOKMARKS) return say(`${app.sets[n].name} has 12 bookmarks already.`);
  to.push(...listOf(d.w).splice(d.i, 1));
  saveList(d.w);
  saveSet(n);
  app.apply();
});

/* ---------- Managing pages ---------- */
function move(i: number, d: number): void {
  const j = i + d;
  if (j < 0 || j >= app.pages.length) return;
  [app.pages[i], app.pages[j]] = [app.pages[j], app.pages[i]];
  savePages();
  app.apply();
  cacheOpen();
}
function rename(n: number, name: string): void {
  app.sets[n].name = name.trim().slice(0, 12) || SET_NAMES[n];
  saveSet(n);
  app.apply();
}
/** Adds a page after the last one and shows it. It takes a bookmark list no page uses, an empty one if there is one. */
export function add(): number | void {
  if (app.pages.length >= MAX_PAGES) return say('Six pages is the limit.');
  const free = [0, 1, 2, 3, 4, 5].filter((n) => !app.pages.some((p) => p.n === n));
  const n = free.find((x) => !app.sets[x].items.length) ?? free[0];
  // The first extra page: the cards so far belong to the first page, so the new page starts empty.
  if (app.pages.length === 1) app.pageCards(app.pages[0].n);
  const used = app.pages.map((p) => p.ic || ICONS[p.n]);
  app.pages.push({ n, ic: ICONS.find((ic) => !used.includes(ic)) });
  savePages();
  showPage(n);
  if (document.querySelector('.panel.open')) document.querySelector<HTMLInputElement>(`#pgList [data-n="${n}"] input`)?.select();
  else open(n, 'rename');
  return n;
}
function remove(n: number): void {
  const i = app.pages.findIndex((p) => p.n === n);
  if (i < 0 || app.pages.length < 2) return;
  const page = app.pages[i], set = structuredClone(app.sets[n]);
  app.pages.splice(i, 1);
  app.sets[n] = { name: SET_NAMES[n], items: [] };
  saveSet(n);
  const back = app.pageCards(n, true);
  // One page left: its own layout becomes the shared one, so it looks the same.
  const only = app.pages.length === 1 ? { ...app.pages[0] } : null, was = { base: app.base, free: app.free };
  if (only?.lay) shared({ ...app.base, ...only.lay }, only.free ?? app.free, app.pages[0]);
  savePages();
  if (app.s.set === n) showPage(app.pages[Math.min(i, app.pages.length - 1)].n);
  else {
    app.apply();
    cacheOpen();
  }
  say(`Deleted ${set.name}.`, () => {
    if (only) {
      shared(was.base, was.free);
      Object.assign(app.pages[0], only);
    }
    app.pages.splice(i, 0, page);
    app.sets[n] = set;
    saveSet(n);
    savePages();
    back();
    showPage(n);
  });
}
function shared(base: typeof app.base, free: typeof app.free, p?: Page): void {
  app.base = base;
  app.free = free;
  cache(BASE_CACHE, base);
  put('settings', base);
  if (free) put('layout', free);
  if (p) {
    delete p.lay;
    delete p.free;
  }
}

/* ---------- The mark's menu ---------- */
let menuFor = -1;
function open(n: number, mode: 'menu' | 'rename' | 'icon' | 'delete' = 'menu'): void {
  const m = rail.querySelector<HTMLElement>(`[data-n="${n}"]`), i = app.pages.findIndex((p) => p.n === n), p = app.pages[i];
  if (!m || !p) return;
  menuFor = n;
  const item = (label: string, fn: () => void, off = false, cls = '') => node('button', { type: 'button', className: cls, textContent: label, disabled: off, onclick: fn });
  menu.replaceChildren();
  if (mode === 'rename') {
    const f = node('input', { className: 'mini', value: nameOf(p), maxLength: 12 });
    f.setAttribute('aria-label', 'Page name');
    const done = () => (close(), rename(n, f.value));
    f.addEventListener('keydown', (e) => e.key === 'Enter' && done());
    menu.append(f, item('Save', done));
  } else if (mode === 'icon') menu.append(icons(p, close));
  else if (mode === 'delete') {
    menu.append(node('p', { textContent: `Delete ${nameOf(p)} with its bookmarks and widgets?` }), item('Delete', () => (close(), remove(n)), false, 'danger'), item('Cancel', close));
  } else
    menu.append(
      item('Rename', () => open(n, 'rename')),
      ...(app.s.pgMarks === 'icon' ? [item('Change icon', () => open(n, 'icon'))] : []),
      item('Move up', () => (close(), move(i, -1)), i === 0),
      item('Move down', () => (close(), move(i, 1)), i === app.pages.length - 1),
      item('Delete', () => open(n, 'delete'), false, 'danger'),
    );
  menu.hidden = false;
  const r = m.getBoundingClientRect(), sr = stage.getBoundingClientRect();
  const x = app.s.pgSide === 'right' ? r.left - sr.left - menu.offsetWidth - 8 : r.right - sr.left + 8;
  menu.style.left = Math.max(8, x) + 'px';
  menu.style.top = Math.max(8, Math.min(r.top - sr.top - 6, stage.clientHeight - menu.offsetHeight - 8)) + 'px';
  const first = menu.querySelector<HTMLElement>('input, [aria-pressed="true"], button:not(:disabled)');
  first?.focus();
  if (first instanceof HTMLInputElement) first.select();
}
/** The 16 icons to choose from for a page, for the mark's menu and for the list in settings. */
function icons(p: Page, done: () => void): HTMLElement {
  const g = node('div', { className: 'pg-icons' });
  for (const name of ICONS) {
    const b = node('button', { type: 'button', innerHTML: draw?.(name) ?? '', title: name, onclick: () => ((p.ic = name), savePages(), app.apply(), done()) });
    b.setAttribute('aria-label', name);
    b.setAttribute('aria-pressed', String((p.ic || ICONS[p.n]) === name));
    g.append(b);
  }
  return g;
}
function close(): void {
  if (menu.hidden) return;
  menu.hidden = true;
  rail.querySelector<HTMLElement>(`[data-n="${menuFor}"]`)?.focus();
}
rail.addEventListener('contextmenu', (e) => {
  const m = (e.target as Element).closest<HTMLElement>('.pg-mark[data-n]');
  if (!m) return;
  e.preventDefault();
  open(Number(m.dataset.n));
});
document.addEventListener('pointerdown', (e) => !menu.contains(e.target as Node) && (menu.hidden = true));
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || (menu.hidden && pick < 0)) return;
  e.stopPropagation();
  if (menu.hidden) choose(-1);
  else close();
}, true);

let timer: ReturnType<typeof setTimeout> | undefined, undo: (() => void) | null = null;
function say(text: string, fn?: () => void): void {
  toast.firstElementChild!.textContent = text;
  toast.lastElementChild!.toggleAttribute('hidden', !fn);
  undo = fn ?? null;
  toast.hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => (toast.hidden = true), 7000);
}
toast.lastElementChild!.addEventListener('click', () => {
  toast.hidden = true;
  undo?.();
});

/* ---------- The page list in settings (Pages). The other page settings are in the panel's own markup. ---------- */
const ARROW = (d: string) => `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
/** The page whose icons are open in the list, or -1. */
let pick = -1;
/** The page whose schedule is open in the list, or -1, and the schedule's own file once loaded. */
let when = -1;
let sched: typeof import('./sched') | null = null;
const CLOCK = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><circle cx="8" cy="8" r="6"/><path d="M8 4.8V8l2.2 1.6"/></svg>';
function choose(n: number): void {
  const was = pick;
  pick = n === pick ? -1 : n;
  when = -1;
  list(true);
  // Focus goes to the icon in use, or back to the page's button once the icons close.
  (document.querySelector<HTMLElement>('#pgList [aria-pressed="true"]') ?? document.querySelector<HTMLElement>(`#pgList [data-n="${was < 0 ? n : was}"] button`))?.focus();
}
export function list(force = false): void {
  const ol = document.getElementById('pgList');
  if (!ol || (!force && ol.contains(document.activeElement))) return;
  // With pages shown as icons, each page has a button with its icon, and pressing it lists the icons under that page.
  const ic = app.s.pgMarks === 'icon' && draw;
  ol.replaceChildren(
    ...app.pages.flatMap((p, i) => {
      const li = node('li');
      li.dataset.n = String(p.n);
      const f = node('input', { className: 'mini grow', value: nameOf(p), maxLength: 12 });
      f.setAttribute('aria-label', `Name of page ${i + 1}`);
      f.addEventListener('change', () => rename(p.n, f.value));
      const btn = (svg: string, label: string, fn: () => void, off = false) => {
        const b = node('button', { type: 'button', className: 'icon-btn', innerHTML: svg, disabled: off, onclick: fn });
        b.setAttribute('aria-label', label);
        return b;
      };
      // The clock opens the page's schedule under it: the page then opens by itself at set times.
      const c = btn(CLOCK, `Open ${nameOf(p)} by itself`, () =>
        void import('./sched').then((m) => {
          sched = m;
          when = when === p.n ? -1 : p.n;
          pick = -1;
          list(true);
          document.querySelector<HTMLElement>(`#pgList [data-n="${p.n}"] .pg-at`)?.focus();
        }));
      c.classList.add('pg-at');
      c.setAttribute('aria-expanded', String(when === p.n));
      c.toggleAttribute('data-on', !!p.at);
      li.append(f, c, btn(ARROW('M7 11V3M3.5 6.5 7 3l3.5 3.5'), `Move ${nameOf(p)} up`, () => move(i, -1), i === 0),
        btn(ARROW('M7 3v8M3.5 7.5 7 11l3.5-3.5'), `Move ${nameOf(p)} down`, () => move(i, 1), i === app.pages.length - 1),
        btn(ARROW('m3.5 3.5 7 7M10.5 3.5l-7 7'), `Delete ${nameOf(p)}`, () => remove(p.n)));
      const rows = [li];
      if (when === p.n && sched) rows.push(node('li', {}, [sched.editor(p, nameOf(p), c)]));
      if (!ic) return rows;
      const b = btn(ic(p.ic || ICONS[p.n]), `Icon of ${nameOf(p)}. Change icon`, () => choose(p.n));
      b.setAttribute('aria-expanded', String(pick === p.n));
      li.prepend(b);
      if (pick === p.n) rows.push(node('li', {}, [icons(p, () => choose(p.n))]));
      return rows;
    }),
  );
}
