// Folders: a few bookmarks under one tile, in the grid or the dock. This file has the card a folder opens into,
// and making a folder by dropping one tile on the middle of another. Loads on first use.
import './folder.css';
import { $, app, homeOf, listOf, moveItem, saveFolder, saveList, stage, type Where } from '../app';
import { MAX_BOOKMARKS } from '../core/bookmarks';
import { loadEditor } from '../lazy';

stage.insertAdjacentHTML(
  'beforeend',
  '<dialog class="fold-card surface" id="folder" aria-labelledby="foldName">' +
    '<input class="fold-name" id="foldName" maxlength="24" autocomplete="off" spellcheck="false" aria-label="Folder name">' +
    '<ul class="tiles fold-list" id="foldList"></ul>' +
    '<p class="fold-note" id="foldNote" role="status">Drag a bookmark outside this card to take it out.</p>' +
    '<div class="fold-foot"><button type="button" class="btn" id="foldAdd">Add</button><button type="button" class="btn" id="foldOpen">Open all</button>' +
    '<span class="spacer"></span><button type="button" class="btn btn-quiet" id="foldUngroup">Ungroup</button><button type="button" class="btn btn-primary" id="foldDone">Done</button></div>' +
    '</dialog>',
);
const dlg = $<HTMLDialogElement>('folder'), nameEl = $<HTMLInputElement>('foldName'), noteEl = $('foldNote');
const NOTE = noteEl.textContent;
let ul = $<HTMLUListElement>('foldList'), fd = '', bound = '', returnTo: HTMLElement | null = null;
const here = (): Where => `f:${fd}`;
/** Where a bookmark taken out of the folder goes: the list the folder sits in. */
const parent = (): Where => (homeOf(fd)?.list === app.dock ? 'dock' : 'grid');

export function open(id: string): void {
  fd = id;
  // A list's drag code is tied to one list, so each folder gets a fresh one.
  if (bound !== id) {
    const fresh = ul.cloneNode(false) as HTMLUListElement;
    ul.replaceWith(fresh);
    ul = fresh;
    app.bindList(ul, here());
    bound = id;
  }
  noteEl.textContent = NOTE;
  if (!dlg.open) {
    returnTo = document.activeElement as HTMLElement | null;
    render();
    dlg.showModal();
    ul.querySelector<HTMLElement>('.tile')?.focus();
  } else render();
}

function render(): void {
  const home = homeOf(fd), items = app.folders[fd] ?? [];
  if (!home) return dlg.close();
  if (document.activeElement !== nameEl) nameEl.value = home.list[home.i].name;
  // The card shows its tiles the way the grid does. Pill tiles become circles, so the card stays a grid.
  const grid = $('tiles').dataset;
  Object.assign(ul.dataset, { shape: grid.shape === 'pill' ? 'circle' : grid.shape, size: grid.size, fill: grid.fill, labels: 'on' });
  ul.setAttribute('aria-label', `Bookmarks in ${home.list[home.i].name}`);
  ul.replaceChildren(...items.map((b, i) => app.tile(b, i, here())));
  $<HTMLButtonElement>('foldAdd').disabled = items.length >= MAX_BOOKMARKS;
}
app.listeners.add(() => dlg.open && render());

nameEl.addEventListener('input', () => {
  const home = homeOf(fd);
  if (!home) return;
  home.list[home.i].name = nameEl.value.trim().slice(0, 24) || 'Folder';
  home.save();
  app.apply();
});
nameEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') ul.querySelector<HTMLElement>('.tile')?.focus();
});

$('foldAdd').addEventListener('click', () => void loadEditor().then((m) => m.openEditor(-1, undefined, here())));
/** Opens every bookmark in a folder, each in a new background tab. */
export function openAll(id: string): void {
  for (const b of app.folders[id] ?? []) void chrome.tabs.create({ url: b.url, active: false });
}
$('foldOpen').addEventListener('click', () => {
  openAll(fd);
  dlg.close();
});
$('foldDone').addEventListener('click', () => dlg.close());
// Ungroup: the bookmarks go back into the list, where the folder was.
export function ungroup(id: string): void {
  const home = homeOf(id), items = app.folders[id] ?? [];
  if (!home) return;
  const room = MAX_BOOKMARKS - home.list.length + 1;
  if (items.length > room) {
    open(id);
    noteEl.textContent = `There is room for ${room} more ${home.list === app.dock ? 'in the dock' : 'on this page'}. Take some out first.`;
    return;
  }
  home.list.splice(home.i, 1, ...items);
  app.folders[id] = [];
  saveFolder(id);
  home.save();
  if (dlg.open) dlg.close();
  app.apply();
}
$('foldUngroup').addEventListener('click', () => ungroup(fd));

/* Outside the card: a press closes it, and a bookmark dropped there leaves the folder. */
const outside = (e: MouseEvent): boolean => {
  const r = dlg.getBoundingClientRect();
  return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
};
dlg.addEventListener('click', (e) => {
  if (e.target === dlg && outside(e)) dlg.close();
});
dlg.addEventListener('dragover', (e) => {
  if (app.drag?.w !== here()) return;
  e.preventDefault();
  dlg.toggleAttribute('data-out', outside(e));
});
dlg.addEventListener('dragleave', () => dlg.removeAttribute('data-out'));
dlg.addEventListener('drop', (e) => {
  const d = app.drag;
  dlg.removeAttribute('data-out');
  if (!d || d.w !== here() || !outside(e)) return;
  e.preventDefault();
  const to = parent();
  if (listOf(to).length >= MAX_BOOKMARKS) {
    noteEl.textContent = to === 'dock' ? 'The dock is full.' : 'This page has 12 bookmarks already.';
    return;
  }
  moveItem(d.w, d.i, to, -1);
});
dlg.addEventListener('close', () => {
  if (returnTo?.isConnected) returnTo.focus();
  // The tile that opened the card was redrawn while it was open: focus its new self.
  else document.querySelector<HTMLElement>(`.tile-wrap[data-fd="${fd}"] .tile`)?.focus();
});

/** Drop a bookmark on another: the two make a new folder in its place. On a folder, the bookmark goes in. */
export function combine(d: { w: Where; i: number }, where: Where, to: number): void {
  const from = listOf(d.w), list = listOf(where), a = from[d.i], b = list[to];
  if (!a || !b || a === b || a.fd) return;
  if (b.fd) return moveItem(d.w, d.i, `f:${b.fd}`, -1);
  const id = Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => (n % 36).toString(36)).join('');
  app.folders[id] = [b, a];
  list[to] = { name: 'Folder', url: '', fd: id };
  from.splice(from.indexOf(a), 1);
  saveFolder(id);
  saveList(where);
  if (d.w !== where) saveList(d.w);
  app.apply();
}
