// The settings panel. It loads the first time the gear is pressed. Every change applies at once,
// saves to chrome.storage.sync, and shows in every open new tab.
import '../styles/panel.css';
import { $, app, effOf, flat, FOLDERS_CACHE, FREE_CACHE, node, resetSettings, saveDock, savePages, saveSet, saveSettings, setSettings, stage, toPhoto } from '../app';
import { cleanItems, readFolders, readSets } from '../core/bookmarks';
import { getIcons, ICON_ID_RE, loadAll, putIcon } from '../later';
import { readPages } from '../core/pages';
import { decodeLook, encodeLook } from '../core/look';
import { LOOKS, lookOf } from '../core/looks';
import { BGS, CHOICES, DEFAULTS, greeting, isScene, PERIODS, periodOf, readSettings, WALLS, type BoolKey, type Period, type Settings } from '../core/settings';
import { loadScenes } from '../core/paint';
import { cache, drop, put, stable } from '../core/store';
import { cleanLayout } from '../core/layout';
import { loadArrange, loadDock, loadPages, loadPhoto, loadPrivacy, loadSites, loadTheme, loadWallpaper, loadWidgets } from '../lazy';
import { localOnly, offline } from '../core/flags';
import { ROOM, widgetCounts } from '../widgets/types';
import { PANEL_HTML, type Pane } from './markup';

stage.insertAdjacentHTML('beforeend', PANEL_HTML);
const panel = $('panel'), body = $('setBody');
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
    const id = `set-${key}-${value}`, lab = node('label', { htmlFor: id, textContent: label });
    // Picture choices: a small drawing of the option, made in CSS, sits over its name.
    if (el.className === 'picks') lab.prepend(node('i', { className: 'g g-' + key + ' g-' + value }));
    el.append(radio(`set-${key}`, id, value, key), lab);
  }
});
WALLS.forEach((name, i) => {
  const id = `wall-${i + 1}`;
  const lab = node('label', { htmlFor: id, className: 'swatch', title: name }, [node('span', { className: 'vh', textContent: name })]);
  lab.dataset.wall = String(i + 1);
  $('swatches').append(radio('set-wall', id, String(i + 1), 'wall'), lab);
});
// The scene thumbnails need the scenes style sheet.
loadScenes();
BGS.forEach(([value, name]) => {
  // A photo is picked from the Photos list itself, so Photo has no tile.
  if (value === 'photo') return;
  const id = `bg-${value}`;
  const prev = node('span', { className: 'bgprev bgart' });
  prev.dataset.bg = value;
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
/** The kind of background the Background screen lists: colors, scenes or photos. */
const kindOf = () => (app.s.bg === 'photo' ? 'p' : isScene(app.s.bg) ? 's' : 'c');
let kind = kindOf();
const lab = (key: keyof typeof CHOICES) => (CHOICES[key] as readonly (readonly [string, string])[]).find(([v]) => v === String(app.s[key as keyof Settings]))?.[1] ?? '';
function sync(): void {
  const s = app.s, glass = s.theme === 'glass', find = panel.hasAttribute('data-find');
  panel.querySelectorAll<HTMLInputElement>('input[data-key]').forEach((el) => {
    const v = s[el.dataset.key as keyof Settings];
    if (el.type === 'radio') el.checked = el.value === String(v);
    else if (el.type === 'checkbox') el.checked = v === true;
    else if (document.activeElement !== el) el.value = String(v);
  });
  $('dimOut').textContent = s.dim + '%';
  $('greetSizeOut').textContent = s.greetSize + '%';
  panel.querySelectorAll<HTMLElement>('[data-glass-only]').forEach((el) => {
    const k = el.dataset.kind;
    el.hidden = !glass || (el.hasAttribute('data-palette-only') && (s.bg === 'photo' || isScene(s.bg))) || (el.hasAttribute('data-photo-only') && s.bg !== 'photo') || (!!k && !find && k !== kind);
  });
  panel.querySelectorAll<HTMLInputElement>('input[name="bgKind"]').forEach((el) => (el.checked = el.value === kind));
  panel.dataset.bg = s.bg;
  $('bmColsBox').hidden = s.bmShape === 'pill';
  panel.querySelectorAll<HTMLElement>('[data-minimal-only]').forEach((el) => (el.hidden = glass));
  // A part that is off: its screen dims and says so.
  panel.querySelectorAll<HTMLElement>('[data-m]').forEach((el) => el.toggleAttribute('data-off', !s[el.dataset.m as BoolKey]));
  $('swatches').inert = s.tod;
  $('todTry').hidden = !s.tod;
  if (!s.tod) todTry = 'now';
  panel.querySelectorAll<HTMLInputElement>('input[name="todTry"]').forEach((el) => (el.checked = el.value === todTry));
  const period = todTry === 'now' ? periodOf(new Date().getHours()) : todTry;
  if (s.tod) stage.dataset.wall = PERIODS[period][1];
  $('todNote').textContent = s.tod
    ? `Showing ${PERIODS[period][0].toLowerCase()}: ${WALLS[Number(PERIODS[period][1]) - 1]} colors. The buttons above only preview each part of the day.`
    : 'Colors change on their own through morning, day, evening and night.';
  const many = app.pages.length > 1;
  $('pgAdd').toggleAttribute('disabled', app.pages.length >= 6);
  panel.querySelectorAll<HTMLElement>('[data-pg2]').forEach((el) => (el.hidden = !many));
  $<HTMLInputElement>('lookCode').value = encodeLook(s);
  const now = stable(lookOf(s));
  for (const l of LOOKS) $('look-' + l.id).setAttribute('aria-pressed', String(stable(l.look) === now));
  $('wRoomOut').textContent = `${+widgetCounts.used.toFixed(2)} of ${ROOM} squares used`;
  $('wRoom').style.width = Math.min(100, (widgetCounts.used / ROOM) * 100) + '%';
  $('wLayout').hidden = !widgetCounts.total;
  // The home list says what is set on each screen, and the Background row shows the background itself.
  const sum = (id: string, text: string) => ($('sum-' + id).textContent = text);
  sum('bg', !glass ? 'Plain' : s.bg === 'photo' ? 'Photo' : BGS.find(([v]) => v === s.bg)![1] + (isScene(s.bg) ? ' scene' : s.tod ? '' : ' · ' + WALLS[+s.wall - 1]));
  sum('greet', s.greet ? greeting(new Date().getHours(), s.name) : 'Off');
  sum('search', s.search ? `Opens links in ${s.openIn === 'new' ? 'a new' : 'the same'} tab` : 'Off');
  sum('bookmarks', s.bookmarks ? `${lab('bmShape')} · ${lab('bmSize')}` + (s.bmShape === 'pill' ? '' : ` · ${s.bmCols} per row`) : 'Off');
  sum('dock', s.dock ? `${lab('dockPos')} · ${lab('dockSize')}` : 'Off');
  sum('widgets', widgetCounts.total ? `${widgetCounts.total} on this page` : 'None yet');
  sum('pages', many ? `${app.pages.length} pages` : 'One page');
  sum('layout', `${lab('layout')} · ${lab('pageSize')} size`);
  sum('privacy', [offline() ? 'Offline' : 'Online when used', localOnly() ? 'This computer only' : 'Chrome sync'].join(' · '));
  const ic = $('ic-bg');
  ic.className = glass ? 'go-i bgprev bgart' : 'go-i';
  ic.dataset.bg = s.bg;
  ic.toggleAttribute('data-scene', isScene(s.bg));
}
app.listeners.add(sync);
$('sum-more').textContent = 'Share, backup, reset';

panel.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.name === 'bgKind') {
    kind = el.value;
    sync();
  }
  const key = el.dataset?.key;
  if (!key) return;
  if (el.type === 'checkbox') setSettings({ [key as BoolKey]: el.checked });
  else if (el.type === 'range') setSettings({ [key]: Number(el.value) } as Partial<Settings>);
  else if ('text' in el.dataset) setSettings({ [key]: el.value } as Partial<Settings>);
  else if (el.checked) setSettings({ [key]: el.value } as Partial<Settings>);
});
$('toGlass').addEventListener('click', () => setSettings({ theme: 'glass' }));

/* ---------- Reset one screen, or everything, with a few seconds to take it back ---------- */
let snap: Settings | null = null, undoT: ReturnType<typeof setTimeout> | undefined;
function undoable(text: string, change: () => void): void {
  snap = { ...app.s };
  todTry = 'now';
  change();
  kind = kindOf();
  sync();
  $('setUndoTx').textContent = text;
  $('setUndo').hidden = false;
  clearTimeout(undoT);
  undoT = setTimeout(endUndo, 9000);
}
function endUndo(): void {
  $('setUndo').hidden = true;
  snap = null;
}
$('setUndoBtn').addEventListener('click', () => {
  if (snap) setSettings(snap);
  kind = kindOf();
  endUndo();
  sync();
});
$('reset').addEventListener('click', () => undoable('Every setting is back to how it started.', resetSettings));
/** What Reset this page also puts back on Background, where the photo choices have no field of their own. */
const BG_KEYS = ['wpPre', 'potd', 'daily', 'wpX', 'wpY', 'wpDark'];
panel.addEventListener('click', (e) => {
  const t = e.target as Element, b = t.closest<HTMLElement>('.go-b, [data-reset], #wpBox .wp-th');
  if (!b) return;
  if (b.id) go(b.id.slice(3) as Pane);
  // A photo picked while another background shows: the background becomes that photo.
  else if (b.matches('.wp-th')) {
    if (app.s.bg !== 'photo' && !t.closest('.wp-x')) toPhoto();
  } else {
    const p = b.parentElement!, keys = [...new Set([...p.querySelectorAll<HTMLElement>('input[data-key]')].map((el) => el.dataset.key!)), ...(cur === 'bg' ? BG_KEYS : [])];
    undoable(`${p.dataset.title} is back to how it started.`, () => setSettings(Object.fromEntries(keys.map((k) => [k, DEFAULTS[k as keyof Settings]]))));
  }
});

// Add a page is here from the start; the list of pages comes with the page bar's own file.
$('pgAdd').addEventListener('click', () => void loadPages().then((m) => m.add()));

/* ---------- Wallpaper: its controls load as their own file ---------- */
void loadWallpaper().then((m) => m.mount());
// The Dock options come with the dock's own file.
void loadDock().then((m) => m.mountPanel());
if (app.pages.length > 1) void loadPages().then((m) => m.list());
$('arrOpen').addEventListener('click', () => void loadArrange().then((m) => m.arrange(true)));

/* ---------- Widgets ---------- */
$('bmSites').addEventListener('click', () => void loadSites().then((m) => m.open()));
$('wGal').addEventListener('click', () => {
  togglePanel(false);
  void loadWidgets().then((m) => m.gallery());
});
$('wTidy').addEventListener('click', () => void loadWidgets().then((m) => m.tidy()));
addEventListener('nexchrome:widgets', sync);

/* ---------- Ready-made looks: one press, and Undo ---------- */
const LOOK_NOTE = $('looksNote').textContent;
$('looks').append(...LOOKS.map(({ id, name, look, sw }) => {
  const b = node('button', { type: 'button', className: 'look', id: 'look-' + id }, [node('span', { className: 'look-sw' }), name]);
  (b.firstChild as HTMLElement).style.background = `linear-gradient(135deg, ${sw[0]}, ${sw[1]})`;
  b.addEventListener('click', () => {
    const was = lookOf(app.s);
    setSettings(look);
    const undo = node('button', { type: 'button', className: 'linkish', textContent: 'Undo' });
    undo.addEventListener('click', () => {
      setSettings(was);
      $('looksNote').textContent = LOOK_NOTE;
    });
    $('looksNote').replaceChildren(`${name} is on. `, undo);
  });
  return b;
}));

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
  const icons = await getIcons([...new Set(flat([...app.sets.flatMap((set) => set.items), ...app.dock]).map((b) => b.ic).filter((id): id is string => !!id))]);
  const data = JSON.stringify({ app: 'Nex Tab', v: 1, settings: app.base, sets: app.sets, pages: app.pages, dock: app.dock, folders: app.folders, layout: all.layout, widgets, events: all.ev, chromeTheme: all.ctheme, icons, ...photos }, null, 2);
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
    // Folders: the backup's take the place of the ones here.
    for (const id of Object.keys(app.folders)) drop('f_' + id);
    app.folders = readFolders(data.folders);
    for (const [id, items] of Object.entries(app.folders)) if (items.length) put('f_' + id, { items });
    cache(FOLDERS_CACHE, app.folders);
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

/* ---------- Moving between the home list and a screen: the one you leave slides out as the next slides in ---------- */
let cur: Pane = 'home';
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const find = $<HTMLInputElement>('setFind');
export function go(id: Pane, back = false): void {
  const prev = $('pane-' + cur), next = $('pane-' + id), home = id === 'home', on = $<HTMLInputElement>('setOn'), m = next.dataset.m;
  const slide = prev !== next && panel.classList.contains('open') && !find.value && !calm.matches;
  clearFind();
  // A slide still running ends at once.
  body.querySelector('.out')?.dispatchEvent(new Event('animationend'));
  if (slide) {
    const top = prev.offsetTop - body.scrollTop;
    prev.style.cssText = `position:absolute;top:${top}px;left:${prev.offsetLeft}px;width:${prev.offsetWidth}px;max-height:${Math.max(0, body.clientHeight - top)}px;overflow:hidden`;
    prev.inert = true;
    prev.classList.add('out', back ? 'outr' : 'outf');
    prev.addEventListener('animationend', () => {
      prev.style.cssText = '';
      prev.classList.remove('out', 'outr', 'outf');
      prev.inert = false;
      prev.hidden = prev.id !== 'pane-' + cur;
    }, { once: true });
  } else prev.hidden = true;
  next.hidden = false;
  next.classList.remove('fwd', 'rev');
  if (slide) {
    void next.offsetWidth;
    next.classList.add(back ? 'rev' : 'fwd');
  }
  $('setTitle').textContent = home ? 'Settings' : next.dataset.title!;
  $('setBack').hidden = home;
  panel.toggleAttribute('data-sub', !home);
  // A part that can be switched off carries its switch at the top of its screen.
  $('setOnBox').hidden = !m;
  if (m) {
    on.dataset.key = m;
    on.setAttribute('aria-label', 'Show the ' + next.dataset.title!.toLowerCase());
  } else delete on.dataset.key;
  if (id === 'bg') kind = kindOf();
  // The theme builder loads only when it is first opened.
  if (id === 'theme') void loadTheme();
  if (id === 'privacy') void loadPrivacy().then((m) => m.show(widgetCounts));
  const from = cur;
  cur = id;
  body.scrollTop = 0;
  sync();
  if (panel.classList.contains('open')) (home ? document.getElementById('go-' + from) ?? $('closePanel') : $('setBack')).focus({ preventScroll: true });
}
/** Back: the theme builder returns to More, every other screen to the home list. */
const back = () => go(cur === 'theme' ? 'more' : 'home', true);
$('setBack').addEventListener('click', back);
$('ctOpen').addEventListener('click', () => go('theme'));

/* ---------- Find a setting: shows every row that matches, from all screens at once ---------- */
function clearFind(): void {
  if (!find.value) return;
  find.value = '';
  filter();
}
function filter(): void {
  const q = find.value.trim().toLowerCase();
  panel.toggleAttribute('data-find', !!q);
  sync();
  let none = !!q;
  panel.querySelectorAll<HTMLDetailsElement>('details').forEach((d) => (d.open = !!q));
  panel.querySelectorAll<HTMLElement>('.pane:not(#pane-home, #pane-theme)').forEach((p) => {
    const whole = !q || p.dataset.title!.toLowerCase().includes(q);
    let some = false;
    p.querySelectorAll<HTMLElement>('.sect').forEach((sect) => {
      const all = whole || (sect.querySelector('.sect-title')?.textContent ?? '').toLowerCase().includes(q);
      let any = false;
      sect.querySelectorAll<HTMLElement>('.card > *').forEach((g) => {
        const hit = all || (g.textContent ?? '').toLowerCase().includes(q) || [...g.querySelectorAll('input, select')].some((x) => (x.getAttribute('aria-label') ?? x.getAttribute('placeholder') ?? '').toLowerCase().includes(q));
        g.classList.toggle('miss', !hit);
        any ||= hit && !g.hidden;
      });
      sect.classList.toggle('miss', !any);
      some ||= any && !sect.hidden;
    });
    p.classList.toggle('miss', !some);
    if (some) none = false;
  });
  $('findNone').hidden = !none;
  body.scrollTop = 0;
}
find.addEventListener('input', filter);

/* ---------- Storage: how much of Chrome's sync space Nex Tab uses ---------- */
const QUOTA = 102400;
async function showUse(): Promise<void> {
  try {
    const used = localOnly() ? new Blob([JSON.stringify(await loadAll())]).size : await chrome.storage.sync.getBytesInUse(null), pct = Math.round((used / QUOTA) * 100), kb = (used / 1024).toFixed(1);
    if (localOnly()) {
      $('storeUse').textContent = `Kept on this computer only (Settings, Privacy): ${kb} KB. Chrome sync is not used.`;
      $('storeUse').classList.remove('warn');
      return;
    }
    $('storeUse').textContent = `Synced data uses ${kb} KB of the 100 KB Chrome gives Nex Tab (${pct}%).` +
      (pct >= 85 ? ' It is nearly full: remove widgets, projects or pages you no longer use, or new changes will not save.' : ' Photos and uploaded icons stay on this computer and do not count.');
    $('storeUse').classList.toggle('warn', pct >= 85);
  } catch {
    $('storeUse').textContent = 'Storage use is not available.';
  }
}

/* ---------- Open and close ---------- */
/** Opens or closes the panel. It opens where it was left in this tab, or on the screen asked for. */
export function togglePanel(open = !panel.classList.contains('open'), to?: Pane): void {
  if (to) go(to);
  panel.classList.toggle('open', open);
  panel.inert = !open;
  gear.setAttribute('aria-expanded', String(open));
  gear.setAttribute('aria-label', open ? 'Close settings' : 'Open settings');
  if (open) {
    sync();
    void showUse();
    $(cur === 'home' ? 'closePanel' : 'setBack').focus({ preventScroll: true });
  } else {
    endUndo();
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
// Escape steps back: out of a search, then to the home list, then it closes the panel.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !panel.classList.contains('open') || document.querySelector('dialog[open]')) return;
  if (find.value) clearFind();
  else if (cur !== 'home') back();
  else togglePanel(false);
});
