// The bookmark form: add, rename, change the address or shortcut, remove. Loads on first use.
import '../styles/editor.css';
import { $, app, bookmarks, saveSet, stage } from '../app';
import { KEY_RE, MAX_BOOKMARKS, nameFor, type Bookmark } from '../core/bookmarks';
import { webAddress } from '../core/classify';
import { dropIcon, getIcons, newIconId, putIcon, shrinkIcon } from '../core/icons';
import { EDITOR_HTML } from './markup';

stage.insertAdjacentHTML('beforeend', EDITOR_HTML);
const editor = $<HTMLDialogElement>('editor');
const nameEl = $<HTMLInputElement>('bmName');
const urlEl = $<HTMLInputElement>('bmUrl');
const keyEl = $<HTMLInputElement>('bmKey');
const errEl = $('bmError');
let editing = -1;
let returnTo: HTMLElement | null = null;

/* ---------- Icon: keep the current one, use a new upload, or go back to the site icon ---------- */
type IconChoice = { kind: 'keep' } | { kind: 'new'; data: string } | { kind: 'clear' };
let iconChoice: IconChoice = { kind: 'keep' };
const prevEl = $('bmIconPrev');
const iconNote = $('bmIconNote');
const ICON_NOTE = 'Optional. A square image looks best. It stays on this computer.';
function showIcon(src: string | null): void {
  prevEl.replaceChildren();
  if (src) prevEl.append(Object.assign(document.createElement('img'), { src, alt: '' }));
  prevEl.hidden = !src;
  $('bmIconClear').hidden = !src;
  $('bmIconPick').textContent = src ? 'Change icon' : 'Upload icon';
}
$('bmIconPick').addEventListener('click', () => $('bmIconFile').click());
$('bmIconClear').addEventListener('click', () => {
  iconChoice = { kind: 'clear' };
  showIcon(null);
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
    showIcon(data);
    iconNote.textContent = ICON_NOTE;
  } catch {
    iconNote.textContent = 'That file could not be read as an image. Try a PNG, JPG, WebP or SVG.';
  }
});

export function openEditor(index: number, presetUrl?: string): void {
  if (index < 0 && bookmarks().length >= MAX_BOOKMARKS) return;
  editing = index;
  returnTo = document.activeElement as HTMLElement | null;
  const b = bookmarks()[index];
  $('editorTitle').textContent = b ? 'Edit bookmark' : 'Add bookmark';
  nameEl.value = b ? b.name : '';
  urlEl.value = (b ? b.url : presetUrl || '').replace(/^https:\/\//, '');
  keyEl.value = b?.key ?? '';
  errEl.textContent = '';
  $('bmRemove').hidden = !b;
  iconChoice = { kind: 'keep' };
  iconNote.textContent = ICON_NOTE;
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

/** The bookmark that owns a shortcut. Shortcuts are unique across all three sets. */
const keyOwner = (key: string): Bookmark | null => {
  for (const set of app.sets) for (const b of set.items) if (b.key === key) return b;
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
$('bmRemove').addEventListener('click', () => {
  const [gone] = bookmarks().splice(editing, 1);
  if (gone?.ic) void dropIcon(gone.ic);
  saveSet(app.s.set);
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
  const list = bookmarks();
  const owner = key ? keyOwner(key) : null;
  if (owner && owner !== list[editing]) return fail(`${owner.name} already uses that shortcut.`, keyEl);
  const entry: Bookmark = { name: (nameEl.value.trim() || nameFor(url)).slice(0, 24), url };
  if (key) entry.key = key;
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
  saveSet(app.s.set);
  app.apply();
  if (editing < 0) {
    const add = $<HTMLButtonElement>('addBtn');
    returnTo = add.disabled ? ($('tiles').lastElementChild?.querySelector('.tile') as HTMLElement | null) : add;
  }
  close();
});
