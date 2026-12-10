// The bookmark form: add, rename, change the address or shortcut, remove. Loads on first use.
import '../styles/editor.css';
import { $, app, flat, FOLDERS_CACHE, listOf, node, saveDock, saveList, saveSet, stage, type Where } from '../app';
import { KEY_RE, MAX_BOOKMARKS, nameFor, styleTileIcon, type Bookmark } from '../core/bookmarks';
import { faviconUrl, isRealIcon } from '../core/favicon';
import { dropIcon, getIcons, newIconId, putIcon, shrinkIcon, webAddress } from '../later';
import { loadSites } from '../lazy';
import { cache, drop, put, stable } from '../core/store';
import type { Site } from '../sites/sitelist';
import { EDITOR_HTML } from './markup';

stage.insertAdjacentHTML('beforeend', EDITOR_HTML);
const editor = $<HTMLDialogElement>('editor');
const nameEl = $<HTMLInputElement>('bmName');
const urlEl = $<HTMLInputElement>('bmUrl');
const keyEl = $<HTMLInputElement>('bmKey');
const errEl = $('bmError');
let editing = -1;
let where: Where = 'grid';
let returnTo: HTMLElement | null = null;

/* ---------- Icon: keep the current one, use a new upload, a ready-made icon, or go back to the site icon ---------- */
type IconChoice = { kind: 'keep' } | { kind: 'new'; data: string } | { kind: 'clear' };
let iconChoice: IconChoice = { kind: 'keep' };
const prevEl = $('bmIconPrev');
const iconNote = $('bmIconNote');
const ICON_NOTE = 'Optional. A square image looks best. It stays on this computer.';
/* Ready-made icons: offered when the address is a site in the list (sites/sitelist.ts), which loads with this form. */
let siteOf: (url: string) => Site | undefined = () => undefined;
/** The ready-made icon in use, the color it brought and the color before it, and whether an upload is showing. */
let si = '', libBg = '', bgWas = '', own = false;
const libBtn = $('bmIconLib');
const match = () => siteOf(webAddress(urlEl.value.trim()) ?? '');
const offer = () => (libBtn.hidden = own || !!si || !match());
void import('../sites/sitelist').then((m) => {
  siteOf = m.siteOf;
  offer();
});
/* Background color and icon size: a few colors, a color picker, and a slider. The preview shows both. */
const PRESETS = ['#ffffff', '#111827', '#ef4444', '#f97316', '#facc15', '#22c55e', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899'];
const bgRow = $('bmBgRow');
const scaleEl = $<HTMLInputElement>('bmScale');
let bg = '';
const swatch = (value: string, label: string) => {
  const id = `bm-bg-${value.replace('#', '') || 'none'}`;
  const r = Object.assign(document.createElement('input'), { type: 'radio', name: 'bmBg', id, value });
  r.addEventListener('change', () => setBg(value));
  const l = Object.assign(document.createElement('label'), { htmlFor: id, title: label, className: 'bg-sw' });
  l.append(Object.assign(document.createElement('span'), { className: 'vh', textContent: label }));
  if (value) l.style.background = value;
  else l.classList.add('bg-none');
  bgRow.append(r, l);
};
swatch('', 'No color');
PRESETS.forEach((c) => swatch(c, c));
const custom = Object.assign(document.createElement('input'), { type: 'color', id: 'bmBgCustom', title: 'Pick any color', value: '#14b8a6' });
custom.setAttribute('aria-label', 'Pick any color');
custom.addEventListener('input', () => setBg(custom.value));
bgRow.append(custom);
function setBg(value: string): void {
  bg = value.toLowerCase();
  bgRow.querySelectorAll<HTMLInputElement>('input[name="bmBg"]').forEach((r) => (r.checked = r.value === bg));
  custom.classList.toggle('on', !!bg && !PRESETS.includes(bg));
  if (bg && !PRESETS.includes(bg)) custom.value = bg;
  paintPreview();
}
scaleEl.addEventListener('input', () => {
  $('bmScaleOut').textContent = scaleEl.value + '%';
  paintPreview();
});
nameEl.addEventListener('input', () => paintPreview());
function paintPreview(): void {
  styleTileIcon(prevEl, { bg: bg || undefined, sc: Number(scaleEl.value) });
  const letter = prevEl.querySelector('.prev-letter');
  if (letter) letter.textContent = (nameEl.value.trim()[0] || urlEl.value.trim()[0] || '?').toUpperCase();
}

function showIcon(src: string | null): void {
  own = !!src;
  const lib = !src && !!si;
  // A site's own logo shows as a picture, like an upload. A one-color drawing is a mask in the text color.
  const pic = src || (lib && si.includes('.') ? 'sites/' + si : '');
  const el = pic ? Object.assign(document.createElement('img'), { src: pic, alt: '' }) : Object.assign(document.createElement('span'), { className: lib ? 'prev-si' : 'prev-letter' });
  if (lib && !pic) el.style.mask = `url(sites/${si}.svg) center/contain no-repeat`;
  prevEl.replaceChildren(el);
  paintPreview();
  offer();
  // Without an upload or a ready-made icon, show the site's own icon when Chrome has one.
  const url = !src && !si && app.s.bmIcon === 'site' ? webAddress(urlEl.value.trim()) : null;
  if (url) {
    const fav = Object.assign(document.createElement('img'), { src: faviconUrl(url), alt: '', className: 'prev-fav' });
    fav.hidden = true;
    prevEl.append(fav);
    void isRealIcon(fav).then((real) => {
      if (!real || !fav.isConnected) return fav.remove();
      fav.hidden = false;
      prevEl.querySelector('.prev-letter')?.remove();
    });
  }
  $('bmIconClear').hidden = !src && !si;
  $('bmIconPick').textContent = src ? 'Change icon' : 'Upload icon';
}
$('bmIconPick').addEventListener('click', () => $('bmIconFile').click());
/** Back to the site's own icon. A ready-made icon's color goes with it, unless it was changed since. */
function noLib(): void {
  const back = si && bg === libBg;
  si = '';
  if (back) setBg(bgWas);
}
$('bmIconClear').addEventListener('click', () => {
  iconChoice = { kind: 'clear' };
  noLib();
  showIcon(null);
});
libBtn.addEventListener('click', () => {
  const m = match();
  if (!m) return;
  iconChoice = { kind: 'clear' };
  si = m.si;
  bgWas = bg;
  setBg((libBg = m.bg ?? ''));
  showIcon(null);
});
// A new address may be a site in the list, and a ready-made icon belongs to the address it was picked for.
urlEl.addEventListener('input', () => {
  if (si && match()?.si !== si) {
    noLib();
    showIcon(null);
  } else offer();
});
$('bmIconFile').addEventListener('change', async (e) => {
  const input = e.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;
  try {
    if (file.size > 10 * 1024 * 1024) throw new Error('too big');
    const data = await shrinkIcon(file);
    iconChoice = { kind: 'new', data };
    si = '';
    showIcon(data);
    iconNote.textContent = ICON_NOTE;
  } catch {
    iconNote.textContent = 'That file could not be read as an image. Try a PNG, JPG, WebP or SVG.';
  }
});

export function openEditor(index: number, presetUrl?: string, at: Where = 'grid'): void {
  if (index < 0 && listOf(at).length >= MAX_BOOKMARKS) return;
  editing = index;
  where = at;
  returnTo = document.activeElement as HTMLElement | null;
  const b = listOf(at)[index];
  $('editorTitle').textContent = b ? 'Edit bookmark' : 'Add bookmark';
  $('bmPop').hidden = !!b;
  nameEl.value = b ? b.name : '';
  urlEl.value = (b ? b.url : presetUrl || '').replace(/^https:\/\//, '');
  keyEl.value = b?.key ?? '';
  errEl.textContent = '';
  $('bmRemove').hidden = !b;
  // One menu moves a bookmark: to the dock, back to the bookmarks, to another page's list, or out of its folder.
  const fold = at.startsWith('f:'), others = app.pages.filter((p) => at !== 'grid' || p.n !== app.s.set);
  pageSel.replaceChildren(new Option('Move to', ''), ...(at !== 'dock' && app.s.dock ? [new Option('Dock', 'd')] : []),
    ...others.map((p) => new Option(app.pages.length < 2 ? (fold ? 'Out of the folder' : 'Bookmarks') : app.sets[p.n].name, String(p.n))));
  pageSel.hidden = !b || pageSel.length < 2;
  iconChoice = { kind: 'keep' };
  iconNote.textContent = ICON_NOTE;
  scaleEl.value = String(b?.sc ?? 100);
  $('bmScaleOut').textContent = scaleEl.value + '%';
  si = b?.si ?? '';
  libBg = (si && b?.bg) || '';
  bgWas = '';
  setBg(b?.bg ?? '');
  showIcon(null);
  if (b?.ic) {
    const id = b.ic;
    void getIcons([id]).then((got) => {
      if (editing === index && iconChoice.kind === 'keep' && got[id]) showIcon(got[id]);
    });
  }
  editor.showModal();
  (b || presetUrl ? nameEl : urlEl).focus();
}

/** The bookmark that owns a shortcut. Shortcuts are unique across every page, the dock and the folders. */
const keyOwner = (key: string): Bookmark | null => {
  for (const b of flat([...app.sets.flatMap((s) => s.items), ...app.dock])) if (b.key === key) return b;
  return null;
};

const close = () => editor.close();
editor.addEventListener('close', () => {
  if (returnTo?.isConnected) returnTo.focus();
});
editor.addEventListener('click', (e) => {
  if (e.target === editor) close();
});
$('bmCancel').addEventListener('click', close);
// Adding: the popular sites screen is one press away, for the same list.
$('bmPop').addEventListener('click', () => {
  close();
  void loadSites().then((m) => m.open(where));
});
// Removing can be undone for a few seconds. An uploaded icon is deleted only once that chance has passed.
$('bmRemove').addEventListener('click', () => {
  removeAt(where, editing);
  returnTo = where.startsWith('f:') && document.getElementById('folder')?.hasAttribute('open') ? null : $('addBtn');
  close();
});
/** Removes a bookmark, with Undo for a few seconds. */
export function removeAt(at: Where, i: number): void {
  const before = snap(), [gone] = listOf(at).splice(i, 1);
  if (!gone) return;
  saveList(at);
  app.apply();
  offerUndo(`Removed ${gone.name}.`, before, () => {
    if (gone.ic && !flat([...app.sets.flatMap((s) => s.items), ...app.dock]).some((b) => b.ic === gone.ic)) void dropIcon(gone.ic);
  });
}
const pageSel = $<HTMLSelectElement>('bmPage');
pageSel.addEventListener('change', () => {
  const v = pageSel.value, dock = v === 'd', to = dock ? listOf('dock') : app.sets[Number(v)]?.items;
  if (!v || !to) return;
  if (to.length >= MAX_BOOKMARKS) {
    errEl.textContent = dock ? 'The dock is full.' : 'That page has 12 bookmarks already.';
    pageSel.value = '';
    return;
  }
  to.push(...listOf(where).splice(editing, 1));
  saveList(where);
  if (dock) saveList('dock');
  else saveSet(Number(v));
  app.apply();
  returnTo = $('addBtn');
  close();
});
$('editorForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = webAddress(urlEl.value.trim());
  const fail = (msg: string, el: HTMLInputElement) => {
    errEl.textContent = msg;
    el.focus();
  };
  if (!url) return fail('Enter a web address, such as github.com.', urlEl);
  const key = keyEl.value.trim().toLowerCase();
  if (key && !KEY_RE.test(key)) return fail('A shortcut is up to 8 letters or numbers.', keyEl);
  const list = listOf(where);
  const owner = key ? keyOwner(key) : null;
  if (owner && owner !== list[editing]) return fail(`${owner.name} already uses that shortcut.`, keyEl);
  const entry: Bookmark = { name: (nameEl.value.trim() || nameFor(url)).slice(0, 24), url };
  if (key) entry.key = key;
  if (bg) entry.bg = bg;
  if (si) entry.si = si;
  if (scaleEl.value !== '100') entry.sc = Number(scaleEl.value);
  const oldIcon = list[editing]?.ic;
  if (iconChoice.kind === 'new') {
    const id = newIconId();
    try {
      await putIcon(id, iconChoice.data);
    } catch {
      return fail('The icon could not be saved. Try a smaller image.', urlEl);
    }
    entry.ic = id;
    if (oldIcon) void dropIcon(oldIcon);
  } else if (iconChoice.kind === 'keep' && oldIcon) entry.ic = oldIcon;
  else if (oldIcon) void dropIcon(oldIcon);
  if (editing >= 0) list[editing] = entry;
  else list.push(entry);
  saveList(where);
  app.apply();
  if (editing < 0 && where === 'grid') {
    const add = $<HTMLButtonElement>('addBtn');
    returnTo = add.disabled ? ($('tiles').lastElementChild?.querySelector('.tile') as HTMLElement | null) : add;
  }
  close();
});

/* ---------- Undo: a short note after a bookmark is removed ---------- */
type Lists = { sets: Bookmark[][]; dock: Bookmark[]; folders: Record<string, Bookmark[]> };
const copy = (): Lists => structuredClone({ sets: app.sets.map((s) => s.items), dock: app.dock, folders: app.folders });
/** Every bookmark list as it is now, taken just before a change that can be undone. */
const snap = copy;

let end: (() => void) | null = null;
/** Shows the note for 8 seconds. Undo puts back the lists the change touched. `done` runs when the chance has passed. */
function offerUndo(text: string, before: Lists, done?: () => void): void {
  end?.();
  const after = copy();
  const btn = node('button', { type: 'button', className: 'linkish', textContent: 'Undo' });
  const note = node('p', { className: 'toast surface undo', role: 'status' }, [text + ' ', btn]);
  const timer = setTimeout(() => end?.(), 8000);
  let later = done;
  end = () => {
    clearTimeout(timer);
    note.remove();
    end = null;
    later?.();
    later = undefined;
  };
  btn.addEventListener('click', () => {
    later = undefined;
    end?.();
    restore(before, after);
    document.querySelector<HTMLElement>('#tiles .tile')?.focus();
  });
  stage.append(note);
}
addEventListener('pagehide', () => end?.());

function restore(was: Lists, after: Lists): void {
  was.sets.forEach((items, i) => {
    if (stable(items) === stable(after.sets[i]) || !app.sets[i]) return;
    app.sets[i].items = items;
    saveSet(i);
  });
  if (stable(was.dock) !== stable(after.dock)) {
    app.dock = was.dock;
    saveDock();
  }
  for (const id of new Set([...Object.keys(was.folders), ...Object.keys(after.folders)])) {
    const items = was.folders[id];
    if (stable(items ?? null) === stable(after.folders[id] ?? null)) continue;
    if (items?.length) {
      app.folders[id] = items;
      put('f_' + id, { items });
    } else {
      delete app.folders[id];
      drop('f_' + id);
    }
  }
  cache(FOLDERS_CACHE, app.folders);
  app.apply();
}
