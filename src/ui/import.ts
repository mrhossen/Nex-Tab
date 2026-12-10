// Import a bookmarks file: the .html file browsers export (in Chrome: Bookmark manager, its ⋮ menu, Export
// bookmarks). Read strictly: only that kind of file, only web addresses, and only as many as fit. Each folder in the
// file can go onto the page on screen, or onto it as one folder. Loaded when a file is first chosen.
import './import.css';
import { $, app, bookmarks, flat, node, saveFolder, saveSet } from '../app';
import { MAX_BOOKMARKS } from '../core/bookmarks';
import { MAX_FILE, parse, type Group } from '../core/bmfile';

/** Adds a folder's links to the page on screen, as many as fit, leaving out ones it already has. Returns an undo. */
export function add(g: Group): { added: number; left: number; same: number; undo: () => void } {
  const list = bookmarks(), have = new Set(flat(list).map((b) => b.url));
  const fresh = g.items.filter((b) => !have.has(b.url));
  const put = fresh.slice(0, Math.max(0, MAX_BOOKMARKS - list.length)).map((b) => ({ ...b }));
  const n = app.s.set;
  list.push(...put);
  saveSet(n);
  app.apply();
  return {
    added: put.length, left: fresh.length - put.length, same: g.items.length - fresh.length,
    undo: () => {
      for (const b of put) if (list.includes(b)) list.splice(list.indexOf(b), 1);
      saveSet(n);
      app.apply();
    },
  };
}

/** Puts a folder's links on the page on screen as one folder of up to 12. Null when the page is full. */
export function asFolder(g: Group): { added: number; left: number; undo: () => void } | null {
  const list = bookmarks();
  if (list.length >= MAX_BOOKMARKS) return null;
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => (n % 36).toString(36)).join('');
  const items = g.items.slice(0, MAX_BOOKMARKS).map((b) => ({ ...b }));
  app.folders[id] = items;
  list.push({ name: g.name, url: '', fd: id });
  saveFolder(id);
  saveSet(app.s.set);
  app.apply();
  return {
    added: items.length, left: g.items.length - items.length,
    undo: () => {
      // An empty folder goes away, from its page too.
      if (app.folders[id]) app.folders[id] = [];
      saveFolder(id);
      app.apply();
    },
  };
}

const s = (n: number, one: string, many = one + 's') => `${n} ${n === 1 ? one : many}`;
/** Reads the chosen file and lists its folders, each with Add here and As a folder. */
export async function read(input: HTMLInputElement): Promise<void> {
  const f = input.files?.[0], box = $('bmImportList');
  input.value = '';
  if (!f) return;
  const groups = f.size > MAX_FILE ? null : parse(await f.text());
  const say = node('p', { className: 'note', role: 'status' });
  const tell = (msg: string, undo?: () => void) => {
    if (!undo) return void (say.textContent = msg);
    const u = node('button', { type: 'button', className: 'linkish', textContent: 'Undo' });
    u.onclick = () => {
      undo();
      say.textContent = 'Undone.';
    };
    say.replaceChildren(msg + ' ', u);
  };
  if (!groups) tell('That is not a bookmarks file. In Chrome, open the Bookmark manager, then its menu, then Export bookmarks.');
  else if (!groups.length) tell('That file has no web links in it.');
  else tell(`Found ${s(groups.length, 'folder')}. Add one to the page on screen, or add it as one folder.`);
  box.replaceChildren(say, ...(groups?.length ? [node('ul', { className: 'imp-list' }, groups.map((g) => {
    const b = (label: string, fn: () => void) => node('button', { type: 'button', className: 'reset', textContent: label, onclick: fn });
    const name = node('span', { className: 'imp-name', textContent: g.name });
    return node('li', {}, [name, node('span', { className: 'note', textContent: s(g.items.length, 'link') }),
      b('Add here', () => {
        const r = add(g);
        tell([r.added ? `Added ${s(r.added, 'link')}.` : 'Nothing added.', r.same ? `${s(r.same, 'was', 'were')} already here.` : '',
          r.left ? `${r.left} did not fit: a page holds ${MAX_BOOKMARKS}.` : ''].filter(Boolean).join(' '), r.added ? r.undo : undefined);
      }),
      b('As a folder', () => {
        const r = asFolder(g);
        if (!r) return tell(`This page is full: it holds ${MAX_BOOKMARKS}. Remove one, or add these on another page.`);
        tell(`Made the folder ${g.name} with ${s(r.added, 'link')}.${r.left ? ` ${r.left} more did not fit: a folder holds ${MAX_BOOKMARKS}.` : ''}`, r.undo);
      })]);
  }))] : []));
}
