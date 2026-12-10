// Project links: up to 8 projects, each with up to 12 links, as a list or as icons. Each project is its own sync
// item (p_<id>), so a long list never pushes the card past Chrome's 8 KB limit per item. The card's own item
// keeps the project order and the project on screen. Projects and links are edited on the card's edit page.
import { app } from '../../app';
import { hostOf, hueOf } from '../../core/bookmarks';
import { webAddress } from '../../later';
import { faviconUrl, isRealIcon } from '../../core/favicon';
import { drop, put as store, stable } from '../../core/store';
import { btn, col, field, mk, onEnter, put, row, str, type Ctx, X, type Face, type Widget } from '../kit';

export const MAX_PROJECTS = 8, MAX_PLINKS = 12, P_HUES = [255, 160, 45, 330, 200, 100];
/** Leaves room under Chrome's 8 KB per item for the key and JSON overhead. */
const MAX_BYTES = 7 * 1024, ID_RE = /^[a-z0-9]{1,12}$/, MANY = 6;
export interface PLink { n: string; u: string }
export interface Project { name: string; hue: number; links: PLink[] }
type D = { order: string[]; cur: number; projects?: Project[] };
const uid = () => Math.random().toString(36).slice(2, 9);

export function cleanProject(raw: unknown): Project | null {
  const p = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!p || typeof p.name !== 'string') return null;
  const links = (Array.isArray(p.links) ? p.links : []).filter((l): l is PLink => !!l && typeof l.u === 'string' && /^https?:\/\/[^/\s]/i.test(l.u))
    .slice(0, MAX_PLINKS).map((l) => ({ n: str(l.n, 24), u: l.u.slice(0, 2048) }));
  const hue = Number.isInteger(p.hue) && (p.hue as number) >= 0 && (p.hue as number) < P_HUES.length ? (p.hue as number) : 0;
  return { name: p.name.trim().slice(0, 24) || 'Project', hue, links };
}
/** The card's own data. A backup may carry the projects inline; they are split out when the card is added. */
export function cleanLinks(d: Record<string, unknown>): Record<string, unknown> {
  const order = (Array.isArray(d.order) ? d.order : []).filter((id): id is string => typeof id === 'string' && ID_RE.test(id));
  const out: Record<string, unknown> = { order: [...new Set(order)].slice(0, MAX_PROJECTS), cur: Number.isInteger(d.cur) && (d.cur as number) >= 0 ? d.cur : 0 };
  if (Array.isArray(d.projects)) out.projects = d.projects.map(cleanProject).filter(Boolean).slice(0, MAX_PROJECTS);
  return out;
}

/* ---------- The projects this page knows, kept in step with sync storage ---------- */
const projects: Record<string, Project> = {};
function take(data: Record<string, unknown>): boolean {
  let changed = false;
  for (const k of Object.keys(data).filter((k) => k.startsWith('p_') && ID_RE.test(k.slice(2)))) {
    const id = k.slice(2), p = cleanProject(data[k]);
    if (stable(p) === stable(projects[id] ?? null)) continue;
    if (p) projects[id] = p;
    else delete projects[id];
    changed = true;
  }
  return changed;
}
const saveProject = (id: string, typing = false) => store('p_' + id, projects[id], typing ? 1200 : 250);
const newProject = (d: D, name: string) => {
  const id = uid();
  projects[id] = { name, hue: d.order.length % P_HUES.length, links: [] };
  saveProject(id);
  d.order.push(id);
  return id;
};
/** Adds a link to a project. Returns why it could not, or an empty string. */
export function addLink(id: string, url: string, name = ''): string {
  const p = projects[id];
  if (!p) return 'Pick a project first.';
  if (p.links.length >= MAX_PLINKS) return `${MAX_PLINKS} links is the limit for a project.`;
  const next = { ...p, links: [...p.links, { n: name.slice(0, 24), u: url.slice(0, 2048) }] };
  if (new Blob([stable(next)]).size > MAX_BYTES) return 'This project is full. Use shorter addresses or another project.';
  projects[id] = next;
  saveProject(id);
  return '';
}
const shown = (d: D) => {
  const order = d.order.filter((id) => projects[id]);
  if (d.cur >= order.length) d.cur = Math.max(0, order.length - 1);
  return order;
};
function openAll(p: Project): void {
  p.links.forEach((l, i) => {
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) void chrome.tabs.create({ url: l.u, active: i === 0 });
    else open(l.u, '_blank');
  });
}

/**
 * Save open tabs: this window's web pages become a new project. Chrome asks for the optional tabs permission the
 * first time (the same one Recently closed tabs uses); nothing is read before the button is pressed.
 * Returns why it could not, or an empty string.
 */
async function saveTabs(w: Widget, ctx: Ctx): Promise<string> {
  const d = w.d as D;
  if (ctx.demo) return '';
  if (shown(d).length >= MAX_PROJECTS) return `${MAX_PROJECTS} projects is the limit.`;
  if (!(await chrome.permissions.request({ permissions: ['tabs'] }).catch(() => false))) return 'Chrome did not allow reading your tabs.';
  const tabs = (await chrome.tabs.query({ currentWindow: true })).filter((t) => /^https?:\/\/[^/\s]/i.test(t.url ?? ''));
  if (!tabs.length) return 'No web pages are open in this window.';
  const id = newProject(d, 'Tabs, ' + new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short' }));
  for (const t of tabs.slice(0, MAX_PLINKS)) if (addLink(id, t.url!, (t.title ?? '').trim())) break;
  d.cur = shown(d).indexOf(id);
  ctx.save(w);
  ctx.redraw(w);
  return '';
}
/** Saves, then shows the edit page, where the new project can be renamed, or where it says why it could not. */
const saveBtn = (w: Widget, ctx: Ctx) => btn('w-link pl-save', 'Save open tabs', () => void saveTabs(w, ctx).then((m) => {
  const page = ctx.edit(w), said = page?.querySelector('.pl-said');
  if (said) said.textContent = m;
  (m ? page?.querySelector<HTMLElement>('.pl-save') : page?.querySelector<HTMLElement>('.pl-pname'))?.focus();
}));

/* ---------- The card ---------- */
let confirming = '';
function icon(l: PLink, cls = ''): HTMLElement {
  const host = hostOf(l.u), ic = mk('span', 'nw-ic' + cls, ((l.n || host)[0] || '?').toUpperCase());
  ic.style.setProperty('--hue', String(hueOf(host)));
  if (app.s.bmIcon === 'site') {
    const img = Object.assign(mk('img'), { src: faviconUrl(l.u), alt: '', hidden: true });
    ic.append(img);
    void isRealIcon(img).then((real) => {
      if (!real) return img.remove();
      img.hidden = false;
      ic.firstChild!.remove();
      ic.classList.add('img');
    });
  }
  return ic;
}
function anchor(l: PLink, cls: string, ...kids: (Node | false)[]): HTMLAnchorElement {
  const a = mk('a', cls, ...kids);
  a.href = l.u;
  a.title = l.u;
  if (app.s.openIn === 'new') a.target = '_blank';
  return a;
}
const link = (l: PLink, host?: boolean) => anchor(l, 'nw-link pl-link', icon(l), mk('span', 'nw-el nw-grow pl-name', l.n || hostOf(l.u)), !!host && mk('small', 'nw-el pl-host', hostOf(l.u)));
const tile = (l: PLink, name?: boolean) => {
  const a = anchor(l, 'nw-tile pl-link', icon(l, ' lg'), !!name && mk('span', 'nw-el pl-name', l.n || hostOf(l.u)));
  a.setAttribute('aria-label', l.n || hostOf(l.u));
  return a;
};
const dot = (p: Project) => {
  const d = mk('span', 'nw-pdot');
  d.style.setProperty('--ph', String(P_HUES[p.hue]));
  return d;
};
function chips(w: Widget, ctx: Ctx, order: string[], editing = false): HTMLElement {
  const d = w.d as D, box = mk('div', 'nw-chips');
  box.setAttribute('role', 'tablist');
  box.setAttribute('aria-label', 'Projects');
  const pick = (i: number) => {
    d.cur = i;
    confirming = '';
    ctx.save(w);
    if (!editing) return ctx.redraw(w, '.nw-pchip', i);
    ctx.redraw(w);
    ctx.edit(w)?.querySelectorAll<HTMLElement>('.nw-pchip')[i]?.focus();
  };
  order.forEach((id, i) => {
    const t = btn('nw-pchip', '', () => pick(i));
    put(t, dot(projects[id]), mk('span', 'nw-el', projects[id].name));
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', String(i === d.cur));
    t.tabIndex = i === d.cur ? 0 : -1;
    t.addEventListener('keydown', (e) => {
      const n = order.length, to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : -1;
      if (to >= 0) {
        e.preventDefault();
        e.stopPropagation();
        pick(to);
      }
    });
    box.append(t);
  });
  return box;
}
function draw(card: HTMLElement, w: Widget, ctx: Ctx): void {
  const d = w.d as D, order = shown(d), z = card.dataset.z, icons = w.v === 'icons';
  const id = order[d.cur], cur = id ? projects[id] : null;
  const pname = (p: Project) => row('nw-tight', dot(p), mk('span', 'nw-t nw-el', p.name));
  const editBtn = (text: string) => btn('w-link', text, () => ctx.edit(w)?.querySelector<HTMLElement>('.pl-url')?.focus());
  if (!cur) return put(card, mk('p', 'nw-s', 'Add a project, then the links you open for it.'), row('', editBtn('Add a project'), z !== 's' && saveBtn(w, ctx)));
  const empty = !cur.links.length && col('nw-grow', mk('p', 'nw-s', 'No links yet. Add the pages you open for this project.'), row('', editBtn('Add links'), z !== 's' && order.length < MAX_PROJECTS && saveBtn(w, ctx)));
  const all = () => {
    const f = mk('div', 'nw-row pl-foot');
    if (confirming === id) {
      put(f, btn('w-btn2 primary', `Open ${cur.links.length} tabs`, () => {
        confirming = '';
        openAll(cur);
        ctx.redraw(w);
      }), btn('w-link', 'Cancel', () => {
        confirming = '';
        ctx.redraw(w, '.pl-open');
      }));
    } else {
      if (cur.links.length > 1) put(f, btn('w-btn2 pl-open', `Open all ${cur.links.length}`, () => {
        if (cur.links.length <= MANY) return openAll(cur);
        confirming = id;
        ctx.redraw(w, '.pl-foot .primary');
      }));
      put(f, editBtn('Edit links'), order.length < MAX_PROJECTS && saveBtn(w, ctx));
    }
    return f;
  };
  if (z === 's') {
    if (empty) return put(card, pname(cur), empty);
    return icons ? put(card, mk('div', 'nw-grid2 nw-fill', ...cur.links.slice(0, 4).map((l) => tile(l))), pname(cur))
      : put(card, pname(cur), col('nw-tight nw-grow', ...cur.links.slice(0, 3).map((l) => link(l))));
  }
  if (z === 'x') return put(card, row('nw-fill nw-wide nw-top', ...order.slice(0, 3).map((pid) => {
    const p = projects[pid];
    return col('nw-grow', pname(p), icons ? mk('div', 'nw-grid3', ...p.links.slice(0, 9).map((l) => tile(l, true))) : col('nw-tight', ...p.links.slice(0, 7).map((l) => link(l))));
  })), all());
  put(card, chips(w, ctx, order));
  if (empty) return put(card, empty);
  if (z === 'm') return icons ? put(card, row('nw-fill nw-even', ...cur.links.slice(0, 5).map((l) => tile(l, true))))
    : put(card, mk('div', 'nw-two nw-grow', ...cur.links.slice(0, 6).map((l) => link(l))));
  put(card, icons ? mk('div', 'nw-grid4 nw-grow', ...cur.links.slice(0, 12).map((l) => tile(l, true))) : col('nw-tight nw-grow', ...cur.links.slice(0, 7).map((l) => link(l, true))), all());
}

/* ---------- The edit page: projects, names, colors and links ---------- */
function edit(box: HTMLElement, w: Widget, ctx: Ctx): void {
  const d = w.d as D, order = shown(d), again = (sel?: string, i = 0) => {
    ctx.redraw(w);
    const page = ctx.edit(w);
    if (sel) page?.querySelectorAll<HTMLElement>(sel)[i]?.focus();
  };
  const tabs = chips(w, ctx, order, true);
  if (order.length < MAX_PROJECTS) {
    const add = btn('nw-pchip pl-add', '+', () => {
      newProject(d, 'New project');
      d.cur = order.length;
      ctx.save(w);
      again('.pl-pname');
      box.ownerDocument.querySelector<HTMLInputElement>('.pl-pname')?.select();
    }, 'Add a project');
    add.title = 'Add a project';
    tabs.append(add);
  }
  const said = mk('p', 'nw-s pl-said');
  said.setAttribute('role', 'status');
  put(box, tabs, order.length < MAX_PROJECTS && row('', saveBtn(w, ctx), said));
  const id = order[d.cur], p = id ? projects[id] : null;
  if (!id || !p) return;
  const name = field({ maxLength: 24, value: p.name, placeholder: 'Project name', className: 'w-field pl-pname' }, 'Project name');
  name.addEventListener('input', () => {
    p.name = name.value.trim().slice(0, 24) || 'Project';
    saveProject(id, true);
    ctx.redraw(w);
    tabs.querySelectorAll('.nw-pchip')[d.cur]?.lastChild?.replaceWith(mk('span', 'nw-el', p.name));
  });
  const colors = mk('div', 'pl-colors');
  colors.setAttribute('role', 'group');
  colors.setAttribute('aria-label', 'Project color');
  P_HUES.forEach((h, i) => {
    const c = btn('pl-color', '', () => {
      p.hue = i;
      saveProject(id);
      again('.pl-color', i);
    }, `Color ${i + 1}`);
    c.style.setProperty('--ph', String(h));
    c.setAttribute('aria-pressed', String(p.hue === i));
    colors.append(c);
  });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= p.links.length) return;
    p.links.splice(to, 0, p.links.splice(from, 1)[0]);
    saveProject(id);
    again('.pl-elink', to);
  };
  const list = mk('ul', 'pl-list');
  let from = -1;
  p.links.forEach((l, i) => {
    const label = l.n || hostOf(l.u), a = mk('a', 'pl-elink', icon(l), mk('span', 'nw-el', label));
    a.href = l.u;
    a.title = 'Alt and the up or down arrow moves this link.';
    a.addEventListener('click', (e) => e.preventDefault());
    a.addEventListener('keydown', (e) => {
      if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        move(i, i + (e.key === 'ArrowUp' ? -1 : 1));
      }
    });
    const x = btn('w-x', '', () => {
      p.links.splice(i, 1);
      saveProject(id);
      again(p.links.length ? '.pl-item .w-x' : '.pl-url', Math.min(i, p.links.length - 1));
    }, `Remove ${label}`);
    x.innerHTML = X;
    const li = mk('li', 'pl-item', a, x);
    li.draggable = true;
    li.addEventListener('dragstart', (e) => ((from = i), e.dataTransfer?.setData('text/plain', l.u)));
    li.addEventListener('dragover', (e) => from >= 0 && e.preventDefault());
    li.addEventListener('drop', (e) => {
      e.preventDefault();
      if (from >= 0 && from !== i) move(from, i);
      from = -1;
    });
    list.append(li);
  });
  put(box, name, colors, p.links.length > 0 && list);
  const err = mk('p', 'nw-s');
  err.setAttribute('role', 'status');
  if (p.links.length < MAX_PLINKS) {
    const url = field({ placeholder: 'Address, such as github.com/you/app', spellcheck: false, className: 'w-field pl-url' }, 'Link address');
    const nm = field({ maxLength: 24, placeholder: 'Name (optional)' }, 'Link name');
    const addIt = () => {
      const u = webAddress(url.value.trim());
      const msg = u ? addLink(id, u, nm.value.trim()) : 'Enter a web address, such as github.com.';
      if (msg) return (err.textContent = msg), url.focus();
      again('.pl-url');
    };
    onEnter(url, addIt);
    onEnter(nm, addIt);
    put(box, url, nm, row('', btn('w-btn2', 'Add link', addIt), err));
  } else put(box, mk('p', 'nw-s', `${MAX_PLINKS} links is the limit for a project.`));
  put(box, row('pl-foot', btn('w-btn2 primary', 'Done', () => ctx.close(w)), btn('w-link danger', 'Delete project', () => {
    const at = d.order.indexOf(id), cur = d.cur, gone = projects[id];
    d.order.splice(at, 1);
    delete projects[id];
    drop('p_' + id);
    d.cur = Math.max(0, cur - 1);
    ctx.save(w);
    again();
    ctx.toast(`Deleted ${gone.name}.`, () => {
      if (d.order.length >= MAX_PROJECTS) return;
      projects[id] = gone;
      saveProject(id);
      d.order.splice(at, 0, id);
      d.cur = cur;
      ctx.save(w);
      ctx.redraw(w);
    });
  })));
}

const face: Face = {
  clean: cleanLinks,
  draw,
  edit,
  take,
  /** A new card gets one project; one from a backup moves its inline projects into their own items. */
  added(w) {
    const d = w.d as D;
    if (d.projects) {
      for (const id of d.order) drop('p_' + id);
      d.order = [];
      d.projects.forEach((p) => (projects[newProject(d, p.name)] = p, saveProject(d.order[d.order.length - 1])));
      delete d.projects;
    } else if (!d.order.length) newProject(d, 'My project');
  },
  /** The card was removed: its projects go too, unless it comes back with Undo. */
  removed: (w) => (w.d as D).order.forEach((id) => drop('p_' + id)),
  restored: (w) => (w.d as D).order.forEach((id) => projects[id] && saveProject(id)),
  /** Paste a link on the card to add it to the project on screen. */
  paste(w, text) {
    const d = w.d as D, id = shown(d)[d.cur], url = text && !/\s/.test(text.trim()) ? webAddress(text.trim()) : null;
    return !!(id && url && !addLink(id, url));
  },
};
export default face;
