// The settings panel. It loads the first time the gear is pressed. Every change applies at once,
// saves to chrome.storage.sync, and shows in every open new tab.
import '../styles/panel.css';
import { $, app, effOf, FREE_CACHE, node, resetSettings, saveDock, savePages, saveSet, saveSettings, setSettings, stage, toPhoto } from '../app';
import { cleanItems, readSets } from '../core/bookmarks';
import { getIcons, ICON_ID_RE, putIcon } from '../core/icons';
import { readPages } from '../core/pages';
import { decodeLook, encodeLook } from '../core/look';
import { BGS, CHOICES, isScene, PERIODS, periodOf, readSettings, WALLS, type BoolKey, type Period, type Settings } from '../core/settings';
import { loadScenes } from '../core/paint';
import { cache, loadAll, put } from '../core/store';
import { cleanLayout } from '../core/layout';
import { loadArrange, loadDock, loadPages, loadPhoto, loadTheme, loadWallpaper, loadWidgets } from '../lazy';
import { firstShape, MAX_WIDGETS, PERMS, ROOM, SIZES, widgetCounts, WTYPES, type WType } from '../widgets/types';
import { PANEL_HTML, TABS, type Tab } from './markup';

stage.insertAdjacentHTML('beforeend', PANEL_HTML);
const panel = $('panel');
const gear = $('gear');
panel.inert = true;

/* ---------- Build the repeated controls ---------- */
const radio = (name: string, id: string, value: string, key?: string) => {
  const r = node('input', { type: 'radio', name, id, value });
  if (key) r.dataset.key = key;
  return r;
};
panel.querySelectorAll<HTMLElement>('[data-seg]').forEach((el) => {
  const key = el.dataset.seg as keyof typeof CHOICES;
  for (const [value, label] of CHOICES[key]) {
    const id = `set-${key}-${value}`;
    el.append(radio(`set-${key}`, id, value, key), node('label', { htmlFor: id, textContent: label }));
  }
});
WALLS.forEach((name, i) => {
  const id = `wall-${i + 1}`;
  const lab = node('label', { htmlFor: id, className: 'swatch', title: name }, [node('span', { className: 'vh', textContent: name })]);
  lab.dataset.wall = String(i + 1);
  $('swatches').append(radio('set-wall', id, String(i + 1), 'wall'), lab);
});
const PLUS = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 4v10M4 9h10"/></svg>';
// The scene thumbnails need the scenes style sheet.
loadScenes();
BGS.forEach(([value, name]) => {
  const id = `bg-${value}`;
  const prev = node('span', { className: 'bgprev bgart' });
  prev.dataset.bg = value;
  if (value === 'photo') prev.innerHTML = PLUS;
  const scene = isScene(value);
  if (scene) prev.dataset.scene = '';
  $(scene ? 'bgScenes' : 'bgStyles').append(radio('set-bg', id, value, 'bg'), node('label', { htmlFor: id, className: 'bg-opt' }, [prev, name]));
});

/* Time of day: the buttons only preview each part of the day. Nothing is saved. */
let todTry: 'now' | Period = 'now';
([['now', 'Now'], ...Object.entries(PERIODS).map(([k, v]) => [k, v[0]])] as [typeof todTry, string][]).forEach(([value, label]) => {
  const id = `tod-try-${value}`;
  const r = radio('todTry', id, value);
  r.addEventListener('change', () => {
    todTry = value;
    sync();
  });
  $('todTry').append(r, node('label', { htmlFor: id, textContent: label }));
});

/* ---------- Keep the controls in step with the settings ---------- */
function sync(): void {
  const s = app.s;
  panel.querySelectorAll<HTMLInputElement>('input[data-key]').forEach((el) => {
    const v = s[el.dataset.key as keyof Settings];
    if (el.type === 'radio') el.checked = el.value === String(v);
    else if (el.type === 'checkbox') el.checked = v === true;
    else if (document.activeElement !== el) el.value = String(v);
  });
  $('dimOut').textContent = s.dim + '%';
  $('greetNameBox').hidden = $('greetSizeBox').hidden = $('greetFontBox').hidden = !s.greet;
  $('greetSizeOut').textContent = s.greetSize + '%';
  panel.querySelectorAll<HTMLElement>('[data-glass-only]').forEach((el) => {
    el.hidden = s.theme !== 'glass' || (el.hasAttribute('data-palette-only') && (s.bg === 'photo' || isScene(s.bg))) || (el.hasAttribute('data-photo-only') && s.bg !== 'photo');
  });
  $('bmColsBox').hidden = s.bmShape === 'pill';
  $('dockOpts').hidden = !s.dock;
  panel.querySelectorAll<HTMLElement>('[data-minimal-only]').forEach((el) => (el.hidden = s.theme === 'glass'));
  panel.querySelectorAll<HTMLElement>('[data-bm-only]').forEach((el) => (el.hidden = !s.bookmarks));
  $('swatches').inert = s.tod;
  $('todTry').hidden = !s.tod;
  if (!s.tod) todTry = 'now';
  panel.querySelectorAll<HTMLInputElement>('input[name="todTry"]').forEach((el) => (el.checked = el.value === todTry));
  const period = todTry === 'now' ? periodOf(new Date().getHours()) : todTry;
  if (s.tod) stage.dataset.wall = PERIODS[period][1];
  $('todNote').textContent = s.tod
    ? `Showing ${PERIODS[period][0].toLowerCase()}: ${WALLS[Number(PERIODS[period][1]) - 1]} colors. The buttons above only preview each part of the day.`
    : 'Colors change on their own through morning, day, evening and night.';
  stage.toggleAttribute('data-has-photo', app.lib.length > 0 || (s.potd && !!app.potd));
  $('pgAdd').toggleAttribute('disabled', app.pages.length >= 6);
  $('pgOpts').hidden = app.pages.length < 2;
  $<HTMLInputElement>('lookCode').value = encodeLook(s);
  renderWidgetAdds();
}
app.listeners.add(sync);

panel.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  const key = el.dataset?.key;
  if (!key) return;
  if (el.type === 'checkbox') setSettings({ [key as BoolKey]: el.checked });
  else if (el.type === 'range') setSettings({ [key]: Number(el.value) } as Partial<Settings>);
  else if ('text' in el.dataset) setSettings({ [key]: el.value } as Partial<Settings>);
  else if (el.checked) {
    if (key === 'bg' && el.value === 'photo') {
      toPhoto();
      return;
    }
    setSettings({ [key]: el.value } as Partial<Settings>);
  }
});
$('reset').addEventListener('click', () => {
  todTry = 'now';
  resetSettings();
});

// Add a page is here from the start; the rest of the Pages group comes with the page bar's own file.
$('pgAdd').addEventListener('click', () => void loadPages().then((m) => m.add()));

/* ---------- Wallpaper: its controls load as their own file ---------- */
void loadWallpaper().then((m) => m.mount());
// The Dock options come with the dock's own file.
void loadDock().then((m) => m.mountPanel());
if (app.pages.length > 1) void loadPages().then((m) => m.list());
$('arrOpen').addEventListener('click', () => void loadArrange().then((m) => m.arrange(true)));

/* ---------- Widgets ---------- */
const PLUS_SMALL = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M7 2.5v9M2.5 7h9"/></svg>';
function renderWidgetAdds(): void {
  const full = widgetCounts.total >= MAX_WIDGETS, room = ROOM - widgetCounts.used;
  $('wAdds').replaceChildren(
    ...(Object.entries(WTYPES) as [WType, (typeof WTYPES)[WType]][]).map(([type, T]) => {
      const have = widgetCounts[type] ?? 0, fits = SIZES[firstShape(type)][3] <= room;
      const b = node('button', { type: 'button', className: 'w-add', innerHTML: PLUS_SMALL });
      b.append(node('span', { textContent: T.name }));
      b.disabled = full || have >= T.max || !fits;
      b.title = have >= T.max ? `${T.max === 1 ? 'Only one' : `Up to ${T.max}`} on the page.` : b.disabled ? 'The page has no room for it. Make a widget smaller or remove one.' : `Add ${T.name}`;
      b.addEventListener('click', async () => {
        // Asked here, in the click itself: Chrome only shows a permission prompt for a click it has just seen.
        const need = PERMS[type];
        if (need && !(await chrome.permissions.request({ permissions: need }).catch(() => false))) return;
        togglePanel(false);
        void loadWidgets().then((m) => m.addWidget(type));
      });
      return b;
    }),
  );
  $('wNote').textContent = `The page holds ${ROOM} small squares of widgets; ${+widgetCounts.used.toFixed(2)} are used. A Circle takes a quarter, a Pill half, Medium 2, Large 4 and Extra large 8. ` +
    'Drag a widget to move it; its round button changes its size, design, style and color.';
  $('wLayout').hidden = widgetCounts.total === 0;
}
$('wGal').addEventListener('click', () => {
  togglePanel(false);
  void loadWidgets().then((m) => m.gallery());
});
$('wTidy').addEventListener('click', () => void loadWidgets().then((m) => m.tidy()));
addEventListener('nexchrome:widgets', renderWidgetAdds);

/* ---------- Share this look ---------- */
$('lookCopy').addEventListener('click', async () => {
  const field = $<HTMLInputElement>('lookCode'), note = $('lookNote');
  try {
    await navigator.clipboard.writeText(field.value);
    note.textContent = 'Copied. Anyone can paste it into their settings to get this look.';
  } catch {
    field.focus();
    field.select();
    note.textContent = 'The code is selected. Copy it with Ctrl+C or Cmd+C.';
  }
});
function applyLook(): void {
  const look = decodeLook($<HTMLInputElement>('lookIn').value), note = $('lookNote');
  if (!look) {
    note.textContent = 'That is not a Nex Tab look code. Check it and try again.';
    return;
  }
  todTry = 'now';
  $<HTMLInputElement>('lookIn').value = '';
  setSettings(look);
  note.textContent = 'Look applied. Your bookmarks did not change.';
}
$('lookApply').addEventListener('click', applyLook);
$('lookIn').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    applyLook();
  }
});

/* ---------- Backup: one JSON file with settings, bookmark sets and widgets, and photos when asked. ---------- */
$('backupExport').addEventListener('click', async () => {
  const all = (await loadAll()) ?? {};
  const ids = Array.isArray(all.wl) ? all.wl : [];
  // Project links keep each project in its own item; the backup carries them inside the card.
  const widgets = ids.map((id) => all['w_' + id] as { type?: string; d?: { order?: string[]; cur?: number } } | undefined).filter(Boolean)
    .map((w) => (w!.type === 'links' ? { ...w, d: { cur: w!.d?.cur, projects: (w!.d?.order ?? []).map((p) => all['p_' + p]).filter(Boolean) } } : w));
  const photos = $<HTMLInputElement>('backupPhotos').checked ? await (await loadPhoto()).photoData() : {};
  // Uploaded icons are small (128 x 128), so they always come along.
  const icons = await getIcons([...new Set([...app.sets.flatMap((set) => set.items), ...app.dock].map((b) => b.ic).filter((id): id is string => !!id))]);
  const data = JSON.stringify({ app: 'Nex Tab', v: 1, settings: app.base, sets: app.sets, pages: app.pages, dock: app.dock, layout: all.layout, widgets, events: all.ev, chromeTheme: all.ctheme, icons, ...photos }, null, 2);
  const url = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  const filename = 'nex-tab-backup.json';
  const a = node('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  $('backupNote').textContent = `Saved ${filename}.`;
});
$('backupImport').addEventListener('click', () => $('backupInput').click());
$('backupInput').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0], note = $('backupNote');
  input.value = '';
  if (!file) return;
  try {
    if (file.size > 24 * 1024 * 1024) throw new Error('too big');
    const data = JSON.parse(await file.text());
    if (!data || !['Nex Tab', 'NexChrome'].includes(data.app) || !Array.isArray(data.sets)) throw new Error('not a backup');
    // A backup from before pages has bookmark sets, and they come in as pages.
    app.base = readSettings(data.settings);
    app.pages = readPages(data.pages, Number(app.base.sets));
    app.sets = readSets(data.sets);
    app.s = effOf(app.pages[0].n);
    saveSettings();
    savePages();
    app.sets.forEach((_, i) => saveSet(i));
    if (data.layout) {
      app.free = cleanLayout(data.layout);
      cache(FREE_CACHE, app.free);
      put('layout', app.free);
    }
    if (Array.isArray(data.dock)) {
      app.dock = cleanItems(data.dock);
      saveDock();
    }
    if (Array.isArray(data.events)) put('ev', data.events.slice(0, 50));
    if (Array.isArray(data.widgets)) await (await loadWidgets()).replaceAll(data.widgets);
    // The Theme tab's design. The tab checks every field when it reads it.
    const theme = !!data.chromeTheme && typeof data.chromeTheme === 'object' && JSON.stringify(data.chromeTheme).length < 4096;
    if (theme) put('ctheme', data.chromeTheme);
    if (data.icons && typeof data.icons === 'object') {
      for (const [id, url] of Object.entries(data.icons as Record<string, unknown>)) {
        if (ICON_ID_RE.test(id) && typeof url === 'string' && /^data:image\/(webp|png);base64,/.test(url) && url.length < 300e3) await putIcon(id, url);
      }
    }
    const photos = Array.isArray(data.photos) && data.photos.length ? await (await loadPhoto()).replacePhotos(data.photos, Array.isArray(data.photoCredits) ? data.photoCredits : []) : 0;
    todTry = 'now';
    app.apply();
    if (photos) note.textContent = `Imported your settings, bookmarks, widgets and ${photos} photo${photos > 1 ? 's' : ''}.`;
    else note.textContent = theme ? 'Imported your settings, bookmarks, widgets and Chrome theme.' : 'Imported your settings, bookmarks and widgets.';
  } catch {
    note.textContent = 'That file is not a Nex Tab backup.';
  }
});

/* ---------- Tabs. The last one used is remembered on this device. ---------- */
const TAB_KEY = 'nx-tab';
const tabIds = TABS.map(([id]) => id);
let tab: Tab = 'look';
try {
  const saved = localStorage.getItem(TAB_KEY) as Tab | null;
  if (saved && tabIds.includes(saved)) tab = saved;
} catch {
  /* storage can be blocked; the first tab is fine */
}
export function showTab(next: Tab, focus = false): void {
  tab = next;
  clearFind();
  // The Chrome theme builder has no tab of its own: it opens from More, which stays lit.
  const lit = next === 'theme' ? 'more' : next;
  for (const id of tabIds) {
    const button = document.getElementById('tab-' + id);
    if (button) {
      button.setAttribute('aria-selected', String(id === lit));
      button.tabIndex = id === lit ? 0 : -1;
    }
    $('pane-' + id).hidden = id !== next;
  }
  // The theme builder loads only when it is first opened.
  if (next === 'theme') void loadTheme().then(() => $('pane-theme').prepend(back));
  $('pane-' + next).scrollTop = 0;
  panel.querySelector('.panel-body')!.scrollTop = 0;
  if (focus) $('tab-' + lit).focus();
  try {
    localStorage.setItem(TAB_KEY, next);
  } catch {
    /* not saved; nothing else depends on it */
  }
}
const back = node('button', { type: 'button', className: 'linkish ct-back', textContent: '‹ Back to More' });
back.addEventListener('click', () => showTab('more', true));
$('ctOpen').addEventListener('click', () => showTab('theme'));
const keys = tabIds.filter((id) => id !== 'theme');
showTab(tab);
for (const id of keys) $('tab-' + id).addEventListener('click', () => showTab(id));
panel.querySelector('.tabs')!.addEventListener('keydown', (e) => {
  const k = (e as KeyboardEvent).key;
  const i = keys.indexOf(tab === 'theme' ? 'more' : tab), n = keys.length;
  const to = k === 'ArrowRight' ? (i + 1) % n : k === 'ArrowLeft' ? (i - 1 + n) % n : k === 'Home' ? 0 : k === 'End' ? n - 1 : -1;
  if (to < 0) return;
  e.preventDefault();
  showTab(keys[to], true);
});

/* ---------- Find a setting: shows every row that matches, from all tabs at once ---------- */
const find = $<HTMLInputElement>('setFind');
function clearFind(): void {
  if (!panel.hasAttribute('data-find')) return;
  find.value = '';
  filter();
}
function filter(): void {
  const q = find.value.trim().toLowerCase();
  panel.toggleAttribute('data-find', !!q);
  panel.querySelectorAll<HTMLElement>('.pane:not(#pane-theme) .sect').forEach((sect) => {
    const all = !q || (sect.querySelector('.sect-title')?.textContent ?? '').toLowerCase().includes(q);
    let any = all;
    sect.querySelectorAll<HTMLElement>('.card > *').forEach((g) => {
      const hit = all || (g.textContent ?? '').toLowerCase().includes(q) || [...g.querySelectorAll('input, select')].some((x) => (x.getAttribute('aria-label') ?? x.getAttribute('placeholder') ?? '').toLowerCase().includes(q));
      g.classList.toggle('miss', !hit);
      any ||= hit;
    });
    sect.classList.toggle('miss', !any);
  });
  const none = !!q && !panel.querySelector('.pane:not(#pane-theme) .sect:not(.miss)');
  $('findNone').hidden = !none;
  panel.querySelector('.panel-body')!.scrollTop = 0;
}
find.insertAdjacentHTML('afterend', '<p class="note find-none" id="findNone" hidden>No setting matches that.</p>');
find.addEventListener('input', filter);
find.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && find.value) {
    e.stopPropagation();
    clearFind();
  }
});

/* ---------- Storage: how much of Chrome's sync space Nex Tab uses ---------- */
const QUOTA = 102400;
async function showUse(): Promise<void> {
  try {
    const used = await chrome.storage.sync.getBytesInUse(null), pct = Math.round((used / QUOTA) * 100);
    $('storeUse').textContent = `Synced data uses ${(used / 1024).toFixed(1)} KB of the 100 KB Chrome gives Nex Tab (${pct}%).` +
      (pct >= 85 ? ' It is nearly full: remove widgets, projects or pages you no longer use, or new changes will not save.' : ' Photos and uploaded icons stay on this computer and do not count.');
    $('storeUse').classList.toggle('warn', pct >= 85);
  } catch {
    $('storeUse').textContent = 'Storage use is not available.';
  }
}

/* ---------- Open and close ---------- */
export function togglePanel(open = !panel.classList.contains('open')): void {
  panel.classList.toggle('open', open);
  panel.inert = !open;
  gear.setAttribute('aria-expanded', String(open));
  gear.setAttribute('aria-label', open ? 'Close settings' : 'Open settings');
  if (open) {
    sync();
    void showUse();
    $('closePanel').focus({ preventScroll: true });
  } else {
    if (todTry !== 'now') {
      todTry = 'now';
      app.apply();
    }
    if (panel.contains(document.activeElement)) gear.focus();
  }
}
$('closePanel').addEventListener('click', () => togglePanel(false));
stage.addEventListener('pointerdown', (e) => {
  const t = e.target as Element;
  if (document.querySelector('dialog[open]') || !panel.classList.contains('open')) return;
  if (!panel.contains(t) && !gear.contains(t) && !t.closest('#emptyOpen')) togglePanel(false);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && panel.classList.contains('open') && !document.querySelector('dialog[open]')) togglePanel(false);
});
