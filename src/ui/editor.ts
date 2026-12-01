// The bookmark form: add, rename, change the address or shortcut, remove. Loads on first use.
import '../styles/editor.css';
import { $, app, bookmarks, saveSet, stage } from '../app';
import { KEY_RE, MAX_BOOKMARKS, nameFor, type Bookmark } from '../core/bookmarks';
import { webAddress } from '../core/classify';
import { EDITOR_HTML } from './markup';

stage.insertAdjacentHTML('beforeend', EDITOR_HTML);
const editor = $<HTMLDialogElement>('editor');
const nameEl = $<HTMLInputElement>('bmName');
const urlEl = $<HTMLInputElement>('bmUrl');
const keyEl = $<HTMLInputElement>('bmKey');
const errEl = $('bmError');
let editing = -1;
let returnTo: HTMLElement | null = null;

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
  bookmarks().splice(editing, 1);
  saveSet(app.s.set);
  app.apply();
  returnTo = $('addBtn');
  close();
});
$('editorForm').addEventListener('submit', (e) => {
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
