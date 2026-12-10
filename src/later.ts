// The parts of the page that wait until after the first frame: reading sync storage and following changes from
// other tabs and devices, paste or drop a link to add, the bar's address check and uploaded icons (the last two are passed on from
// here, so they come in this one file rather than two more small ones), and the note when sync storage is full.
import { app, BASE_CACHE, bookmarks, cacheOpen, DOCK_CACHE, effOf, FOLDERS_CACHE, FREE_CACHE, isField, node, PAGES_CACHE, stage } from './app';
import { cleanFolder, cleanItems, MAX_BOOKMARKS, readSets } from './core/bookmarks';
import { webAddress } from './core/classify';
export { classify, webAddress } from './core/classify';
export { dropIcon, getIcons, ICON_ID_RE, newIconId, onIconChange, putIcon, shrinkIcon } from './core/icons';
import { cleanLayout } from './core/layout';
import { readPages } from './core/pages';
import { readSettings } from './core/settings';
import { cache, drop, stable } from './core/store';
import { loadAll, onRemoteChange } from './core/remote';
export { loadAll, onRemoteChange, ours } from './core/remote';
import { loadEditor, loadPanel, loadStart, loadWidgets } from './lazy';

/* Paste to add: a link pasted anywhere on the page opens the add form with it filled in. */
document.addEventListener('paste', (e) => {
  if (document.querySelector('dialog[open]') || !app.s.bookmarks || isField(e.target) || bookmarks().length >= MAX_BOOKMARKS) return;
  const text = (e.clipboardData?.getData('text') || '').trim();
  const url = text && !/\s/.test(text) ? webAddress(text) : null;
  if (!url) return;
  e.preventDefault();
  void loadEditor().then((m) => m.openEditor(-1, url));
});
/* Drop a link from another tab or app on the page: the add form opens with it filled in, as with paste. */
const outside = (e: DragEvent) => !app.drag && !!e.dataTransfer?.types.includes('text/uri-list') && !document.querySelector('dialog[open]');
document.addEventListener('dragover', (e) => {
  if (outside(e)) e.preventDefault();
});
document.addEventListener('drop', (e) => {
  if (!outside(e)) return;
  e.preventDefault();
  const url = webAddress(e.dataTransfer!.getData('text/uri-list').split(/\r?\n/).find((l) => l && l[0] !== '#') ?? '');
  if (url && app.s.bookmarks && bookmarks().length < MAX_BOOKMARKS) void loadEditor().then((m) => m.openEditor(-1, url));
});

/* Chrome's sync storage is full: say so once, since the change on screen did not save. */
addEventListener('nexchrome:full', () => {
  const more = node('button', { type: 'button', className: 'linkish', textContent: 'See storage' });
  const t = node('p', { className: 'toast surface', role: 'alert' }, ['Sync storage is full, so your last change was not saved. ', more]);
  more.addEventListener('click', () => void loadPanel().then((m) => m.togglePanel(true, 'more')));
  t.addEventListener('click', () => t.remove());
  stage.append(t);
});

/* Sync storage is the source of truth: read it once, then follow changes from other tabs and devices. */
function takeRemote(data: Record<string, unknown>): void {
  const was = stable([app.s, app.pages]);
  // A page list nobody has changed yet follows the old Bookmark sets setting.
  const plain = stable(app.pages) === stable(readPages(null, Number(app.base.sets)));
  if ('settings' in data) {
    app.base = readSettings(data.settings ?? null);
    cache(BASE_CACHE, app.base);
  }
  if ('pages' in data || ('settings' in data && plain)) {
    app.pages = readPages(data.pages, Number(app.base.sets));
    cache(PAGES_CACHE, app.pages);
  }
  if ('layout' in data) {
    app.free = data.layout ? cleanLayout(data.layout) : null;
    cache(FREE_CACHE, app.free);
  }
  let changed = 'layout' in data;
  if ('dock' in data) {
    const items = cleanItems((data.dock as { items?: unknown } | null)?.items);
    if (stable(items) !== stable(app.dock)) {
      app.dock = items;
      cache(DOCK_CACHE, { name: 'Dock', items });
      changed = true;
    }
  }
  if (app.sets.some((_, i) => 'set' + i in data)) {
    const merged = readSets(app.sets.map((set, i) => ('set' + i in data ? data['set' + i] : set)));
    if (stable(merged) !== stable(app.sets)) {
      app.sets = merged;
      changed = true;
    }
  }
  // Folders: one item each. A folder removed elsewhere comes as undefined.
  for (const [k, v] of Object.entries(data)) {
    if (!k.startsWith('f_')) continue;
    const id = k.slice(2), items = v === undefined || v === null ? null : cleanFolder(v);
    if (stable(items) === stable(app.folders[id] ?? null)) continue;
    if (items) app.folders[id] = items;
    else delete app.folders[id];
    cache(FOLDERS_CACHE, app.folders);
    changed = true;
  }
  // A page deleted elsewhere falls back to the first page.
  app.s = effOf(app.s.set);
  cacheOpen();
  const turned = stable([app.s, app.pages]) !== was;
  if (changed || turned) app.apply();
  if (turned) app.onPage();
  if (Object.keys(data).some((k) => k === 'wl' || k === 'ev' || k.startsWith('w_') || k.startsWith('p_'))) {
    void loadWidgets().then((m) => m.takeRemote(data));
  }
}
void loadAll().then((all) => {
  if (!all) return;
  const sets = Object.fromEntries(app.sets.map((_, i) => ['set' + i, all['set' + i]]));
  // Every folder: the ones synced, and none left over from this computer's copy.
  const folders: Record<string, unknown> = Object.fromEntries(Object.keys(app.folders).map((id) => ['f_' + id, undefined]));
  for (const k of Object.keys(all)) if (k.startsWith('f_')) folders[k] = all[k];
  takeRemote({ settings: all.settings ?? null, pages: all.pages ?? null, ...sets, dock: all.dock ?? null, layout: all.layout ?? null, ...folders });
  // A folder nobody's list points to any more, from a change cut short, is cleared away.
  const used = new Set([...app.sets.flatMap((set) => set.items), ...app.dock].map((b) => b.fd));
  for (const id of Object.keys(app.folders)) if (!used.has(id)) {
    delete app.folders[id];
    drop('f_' + id);
    cache(FOLDERS_CACHE, app.folders);
  }
  // Saved themes from versions 0.2 to 0.4, which had a theme feature. Unknown settings are already ignored.
  if (all.themes) drop('themes');
  if (Array.isArray(all.wl) && all.wl.length) void loadWidgets().then((m) => m.start(all));
  // A computer with nothing set up yet gets the first-run card, once.
  const fresh = !all.settings && !(Array.isArray(all.wl) && all.wl.length) && !app.dock.length && app.sets.every((set) => !set.items.length);
  if (fresh && !localStorage.getItem('nx-start')) void loadStart().then((m) => m.show());
});
onRemoteChange(takeRemote);
