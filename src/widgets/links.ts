// Project links: one card with up to 8 projects, each with up to 12 links. Each project is its own
// sync item (p_<id>), so a long list never pushes the card past Chrome's 8 KB limit per item. The card's
// own item keeps the project order and the project on screen.
import { app, node } from '../app';
import { hostOf, hueOf } from '../core/bookmarks';
import { webAddress } from '../core/classify';
import { faviconUrl, isRealIcon } from '../core/favicon';
import { drop, put, stable } from '../core/store';
import type { WCtx } from './bodies';
import type { Widget } from './widgets';

export const MAX_PROJECTS = 8, MAX_PLINKS = 12, P_HUES = [255, 160, 45, 330, 200, 100];
/** Leaves room under Chrome's 8 KB per item for the key and JSON overhead. */
const MAX_BYTES = 7 * 1024;
const ID_RE = /^[a-z0-9]{1,12}$/;
const MANY = 6;

export interface PLink {
  n: string;
  u: string;
}
export interface Project {
  name: string;
  hue: number;
  links: PLink[];
}
type LinksData = { order: string[]; cur: number };

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
const uid = () => Math.random().toString(36).slice(2, 9);

export function cleanProject(raw: unknown): Project | null {
  const p = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : null;
  if (!p || typeof p.name !== 'string') return null;
  const links = (Array.isArray(p.links) ? p.links : [])
    .filter((l): l is PLink => !!l && typeof l.u === 'string' && /^https?:\/\/[^/\s]/i.test(l.u))
    .slice(0, MAX_PLINKS)
    .map((l) => ({ n: str(l.n, 24), u: l.u.slice(0, 2048) }));
  return { name: p.name.trim().slice(0, 24) || 'Project', hue: Number.isInteger(p.hue) && (p.hue as number) >= 0 && (p.hue as number) < P_HUES.length ? (p.hue as number) : 0, links };
}

/** The card's own data. A backup or the preview may carry the projects inline; they are split out on load. */
export function cleanLinks(d: Record<string, unknown>): Record<string, unknown> {
  const order = (Array.isArray(d.order) ? d.order : []).filter((id): id is string => typeof id === 'string' && ID_RE.test(id));
  const out: Record<string, unknown> = { order: [...new Set(order)].slice(0, MAX_PROJECTS), cur: 0 };
  if (Array.isArray(d.projects)) out.projects = d.projects.map(cleanProject).filter(Boolean).slice(0, MAX_PROJECTS);
  out.cur = Number.isInteger(d.cur) && (d.cur as number) >= 0 ? d.cur : 0;
  return out;
}

/* ---------- The projects this page knows, kept in step with sync storage ---------- */
const projects: Record<string, Project> = {};
export const projectKeys = (data: Record<string, unknown>) => Object.keys(data).filter((k) => k.startsWith('p_') && ID_RE.test(k.slice(2)));
/** Takes projects from storage: everything on start, or the keys that changed elsewhere. */
export function takeProjects(data: Record<string, unknown>): boolean {
  let changed = false;
  for (const k of projectKeys(data)) {
    const id = k.slice(2), p = cleanProject(data[k]);
    if (stable(p) === stable(projects[id] ?? null)) continue;
    if (p) projects[id] = p;
    else delete projects[id];
    changed = true;
  }
  return changed;
}
const saveProject = (id: string, typing = false) => put('p_' + id, projects[id], typing ? 1200 : 250);

/** Moves inline projects (from a backup) into their own items. */
export function adoptProjects(w: Widget): void {
  const d = w.d as LinksData & { projects?: Project[] };
  if (!d.projects) return;
  for (const id of d.order) drop('p_' + id);
  d.order = d.projects.map((p) => {
    const id = uid();
    projects[id] = p;
    saveProject(id);
    return id;
  });
  delete d.projects;
}
/** For the backup file: the card with its projects inline. */
export const withProjects = (w: Record<string, unknown>): Record<string, unknown> => {
  const d = (w.d ?? {}) as LinksData;
  return { ...w, d: { cur: d.cur, projects: (d.order ?? []).map((id) => projects[id]).filter(Boolean) } };
};
/** The card was removed: its projects go too, unless it comes back with Undo. */
export const dropProjects = (w: Widget) => (w.d as LinksData).order.forEach((id) => drop('p_' + id));
export const restoreProjects = (w: Widget) => (w.d as LinksData).order.forEach((id) => projects[id] && saveProject(id));
export const linksOf = (all: Record<string, unknown>, w: Record<string, unknown>): Record<string, unknown> => {
  takeProjects(all);
  return withProjects(w);
};

/* ---------- The card ---------- */
const X = '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="m3 3 6 6M9 3 3 9"/></svg>';
const PLUS = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M7 2.5v9M2.5 7h9"/></svg>';
let confirming = '';

export function linksBody(w: Widget, body: HTMLElement, ctx: WCtx, toast: (text: string, undo: () => void) => void): void {
  const d = w.d as LinksData;
  // A project that has not synced in yet stays in the order, just not on screen.
  const order = d.order.filter((id) => projects[id]);
  if (d.cur >= order.length) d.cur = Math.max(0, order.length - 1);
  const editing = ctx.editing.has(w.id);
  const save = () => ctx.save(w);
  const refill = (sel?: string, i = 0) => {
    ctx.refill(w);
    if (sel) (ctx.card(w)?.querySelectorAll<HTMLElement>(sel)[i])?.focus();
  };

  const tabs = node('div', { className: 'pl-tabs' });
  tabs.setAttribute('role', 'tablist');
  tabs.setAttribute('aria-label', 'Projects');
  const pick = (i: number) => {
    d.cur = i;
    confirming = '';
    save();
    refill('.pl-tab', i);
  };
  order.forEach((id, i) => {
    const p = projects[id];
    const t = node('button', { type: 'button', className: 'pl-tab', tabIndex: i === d.cur ? 0 : -1 }, [node('span', { className: 'pl-dot' }), node('span', { textContent: p.name })]);
    t.setAttribute('role', 'tab');
    t.setAttribute('aria-selected', String(i === d.cur));
    t.style.setProperty('--ph', String(P_HUES[p.hue]));
    t.addEventListener('click', () => pick(i));
    t.addEventListener('keydown', (e) => {
      const n = order.length, to = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i - 1 + n) % n : -1;
      if (to >= 0) {
        e.preventDefault();
        pick(to);
      }
    });
    tabs.append(t);
  });
  if (order.length < MAX_PROJECTS) {
    const add = node('button', { type: 'button', className: 'pl-tab pl-add', innerHTML: PLUS, title: 'Add a project' });
    add.setAttribute('aria-label', 'Add a project');
    add.addEventListener('click', () => {
      const id = uid();
      projects[id] = { name: 'New project', hue: order.length % P_HUES.length, links: [] };
      saveProject(id);
      d.order.push(id);
      d.cur = order.length;
      ctx.editing.add(w.id);
      save();
      ctx.refill(w);
      const f = ctx.card(w)?.querySelector<HTMLInputElement>('.pl-pname');
      f?.focus();
      f?.select();
    });
    tabs.append(add);
  }
  body.append(tabs);

  const id = order[d.cur], p = id ? projects[id] : null;
  if (!id || !p) {
    body.append(node('p', { className: 'w-sub', textContent: 'Add a project with +, then the links you open for it.' }));
    return;
  }

  if (editing) {
    const name = node('input', { className: 'w-field pl-pname', type: 'text', maxLength: 24, value: p.name, autocomplete: 'off', placeholder: 'Project name' });
    name.setAttribute('aria-label', 'Project name');
    name.addEventListener('input', () => {
      p.name = name.value.trim().slice(0, 24) || 'Project';
      (tabs.children[d.cur]?.lastChild as HTMLElement | null)?.replaceChildren(p.name);
      saveProject(id, true);
    });
    const colors = node('div', { className: 'pl-colors' });
    colors.setAttribute('role', 'group');
    colors.setAttribute('aria-label', 'Project color');
    P_HUES.forEach((h, i) => {
      const c = node('button', { type: 'button', className: 'pl-color', title: `Color ${i + 1}` });
      c.style.setProperty('--ph', String(h));
      c.setAttribute('aria-pressed', String(p.hue === i));
      c.setAttribute('aria-label', `Color ${i + 1}`);
      c.addEventListener('click', () => {
        p.hue = i;
        saveProject(id);
        refill('.pl-color', i);
      });
      colors.append(c);
    });
    body.append(name, colors);
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= p.links.length) return;
    p.links.splice(to, 0, p.links.splice(from, 1)[0]);
    saveProject(id);
    refill('.pl-link', to);
  };
  const list = node('ul', { className: 'pl-list' });
  let dragFrom = -1;
  p.links.forEach((l, i) => {
    const host = hostOf(l.u), label = l.n || host;
    const ic = node('span', { className: 'pl-ic', textContent: (label[0] || '?').toUpperCase() });
    ic.style.setProperty('--hue', String(hueOf(host)));
    if (app.s.bmIcon === 'site') {
      const img = node('img', { src: faviconUrl(l.u), alt: '', hidden: true });
      ic.append(img);
      void isRealIcon(img).then((real) => {
        if (!real) return img.remove();
        img.hidden = false;
        ic.classList.add('has-img');
      });
    }
    const a = node('a', { className: 'pl-link', href: l.u, title: l.u }, [ic, node('span', { className: 'pl-name', textContent: label }), node('span', { className: 'pl-host', textContent: host })]);
    if (app.s.openIn === 'new') a.target = '_blank';
    const li = node('li', { className: 'pl-item' }, [a]);
    if (editing) {
      a.addEventListener('click', (e) => e.preventDefault());
      a.addEventListener('keydown', (e) => {
        if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
          e.preventDefault();
          move(i, i + (e.key === 'ArrowUp' ? -1 : 1));
        }
      });
      a.setAttribute('aria-description', 'Alt and the up or down arrow moves this link.');
      li.draggable = true;
      li.addEventListener('dragstart', (e) => {
        dragFrom = i;
        e.dataTransfer?.setData('text/plain', l.u);
      });
      li.addEventListener('dragover', (e) => dragFrom >= 0 && e.preventDefault());
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        if (dragFrom >= 0 && dragFrom !== i) move(dragFrom, i);
        dragFrom = -1;
      });
      const x = node('button', { type: 'button', className: 'w-x pl-x', innerHTML: X });
      x.setAttribute('aria-label', `Remove ${label}`);
      x.addEventListener('click', () => {
        p.links.splice(i, 1);
        saveProject(id);
        refill(p.links.length ? '.pl-x' : '.pl-url', Math.min(i, p.links.length - 1));
      });
      li.append(x);
    }
    list.append(li);
  });
  if (p.links.length) body.append(list);
  else if (!editing) body.append(node('p', { className: 'w-sub', textContent: 'No links yet. Add the pages you open for this project.' }));

  if (editing) {
    const err = node('p', { className: 'w-sub', role: 'status' });
    if (p.links.length < MAX_PLINKS) {
      const url = node('input', { className: 'w-field pl-url', type: 'text', placeholder: 'Address, such as github.com/you/app', autocomplete: 'off', spellcheck: false });
      url.setAttribute('aria-label', 'Link address');
      const nm = node('input', { className: 'w-field', type: 'text', maxLength: 24, placeholder: 'Name (optional)', autocomplete: 'off' });
      nm.setAttribute('aria-label', 'Link name');
      const addIt = () => {
        const u = webAddress(url.value.trim());
        if (!u) {
          err.textContent = 'Enter a web address, such as github.com.';
          return url.focus();
        }
        const msg = addLink(id, u, nm.value.trim());
        if (msg) {
          err.textContent = msg;
          return url.focus();
        }
        refill('.pl-url');
      };
      [url, nm].forEach((f) =>
        f.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && !e.isComposing) {
            e.preventDefault();
            addIt();
          }
        }),
      );
      const addBtn = node('button', { type: 'button', className: 'w-btn2', textContent: 'Add link' });
      addBtn.addEventListener('click', addIt);
      body.append(url, nm, node('div', { className: 'w-row' }, [addBtn, err]));
    } else body.append(node('p', { className: 'w-sub', textContent: `${MAX_PLINKS} links is the limit for a project.` }));
    const done = node('button', { type: 'button', className: 'w-btn2 primary', textContent: 'Done' });
    done.addEventListener('click', () => {
      ctx.editing.delete(w.id);
      save();
      refill('.pl-tab', d.cur);
    });
    const del = node('button', { type: 'button', className: 'w-link danger', textContent: 'Delete project' });
    del.addEventListener('click', () => {
      const at = d.order.indexOf(id), cur = d.cur, gone = projects[id];
      d.order.splice(at, 1);
      delete projects[id];
      drop('p_' + id);
      d.cur = Math.max(0, cur - 1);
      ctx.editing.delete(w.id);
      save();
      ctx.refill(w);
      toast(`Deleted ${gone.name}.`, () => {
        if (d.order.length >= MAX_PROJECTS) return;
        projects[id] = gone;
        saveProject(id);
        d.order.splice(at, 0, id);
        d.cur = cur;
        save();
        refill('.pl-tab', cur);
      });
    });
    body.append(node('div', { className: 'pl-foot' }, [done, del]));
    return;
  }

  const foot = node('div', { className: 'pl-foot' });
  if (confirming === id) {
    const yes = node('button', { type: 'button', className: 'w-btn2 primary', textContent: `Open ${p.links.length} tabs` });
    yes.addEventListener('click', () => {
      confirming = '';
      openAll(p);
      refill();
    });
    const no = node('button', { type: 'button', className: 'w-link', textContent: 'Cancel' });
    no.addEventListener('click', () => {
      confirming = '';
      refill('.pl-open');
    });
    foot.append(yes, no);
  } else {
    if (p.links.length > 1) {
      const all = node('button', { type: 'button', className: 'w-btn2 pl-open', textContent: `Open all ${p.links.length}` });
      all.addEventListener('click', () => {
        if (p.links.length > MANY) {
          confirming = id;
          refill('.pl-foot .primary');
        } else openAll(p);
      });
      foot.append(all);
    }
    const ed = node('button', { type: 'button', className: 'w-link', textContent: p.links.length ? 'Edit links' : 'Add links' });
    ed.addEventListener('click', () => {
      ctx.editing.add(w.id);
      refill('.pl-url');
    });
    foot.append(ed);
  }
  body.append(foot);
}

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
/** Paste a link while the card is focused to add it to the project on screen. */
export function pasteLink(w: Widget, text: string): boolean {
  const d = w.d as LinksData, id = d.order.filter((k) => projects[k])[d.cur];
  const url = text && !/\s/.test(text.trim()) ? webAddress(text.trim()) : null;
  return !!(id && url && !addLink(id, url));
}

function openAll(p: Project): void {
  p.links.forEach((l, i) => {
    if (typeof chrome !== 'undefined' && chrome.tabs?.create) void chrome.tabs.create({ url: l.u, active: i === 0 });
    else open(l.u, '_blank');
  });
}
