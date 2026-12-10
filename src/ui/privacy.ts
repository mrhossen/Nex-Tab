// Settings, Privacy: what goes online and when, where your things are kept, and which permissions Chrome has
// given Nex Tab. It loads the first time the screen opens. Offline and This computer only are about this
// computer, so they are kept on it (core/flags.ts) and never synced.
import { $, app, node } from '../app';
import { LOCAL, localOnly, offline, OFFLINE, setFlag } from '../core/flags';
import { flush } from '../core/store';
import { ours } from '../later';

/**
 * Moves every item to this computer only, or back to Chrome sync. The items are copied first and the choice
 * changes only once the copy is saved, so a copy Chrome refuses (sync is full) leaves everything as it was.
 * Moving back replaces what sync holds and clears this computer's copy. Moving here leaves the synced copy in sync
 * until it is removed below.
 */
async function moveTo(local: boolean): Promise<void> {
  if (local === localOnly()) return;
  flush();
  const from = chrome.storage[local ? 'sync' : 'local'], to = chrome.storage[local ? 'local' : 'sync'];
  const items = ours(await from.get(null)), old = Object.keys(ours(await to.get(null))).filter((k) => !(k in items));
  await to.set(items);
  if (old.length) await to.remove(old);
  setFlag(LOCAL, local);
  // Back in sync, this computer's copy is not needed.
  if (!local) await from.remove(Object.keys(items));
}
/** Removes Nex Tab's items from Chrome sync. Other computers that sync then start fresh. */
const clearSynced = async () => chrome.storage.sync.remove(Object.keys(ours(await chrome.storage.sync.get(null))));

const off = $<HTMLInputElement>('offline'), loc = $<HTMLInputElement>('localOnly');
const say = (id: string, text: string) => ($(id).textContent = text);
const li = (name: string, state: string, ...more: Node[]) => node('li', {}, [node('span', {}, [node('b', { textContent: name }), node('small', { textContent: state })]), ...more]);

/** Each permission in plain words. Optional ones can be given back here. A widget asks again if it needs one. */
const PERMS: Record<string, string> = {
  storage: 'Keeps your settings, bookmarks and widgets',
  search: 'Sends what you search for to your default search engine',
  favicon: 'Shows the site icons Chrome already has',
  sessions: 'Recently closed tabs widget: the tabs you closed',
  tabs: 'Recently closed tabs and Save open tabs: tab names and addresses',
  topSites: 'Most visited widget: the sites you open most',
};
const OPTIONAL = ['sessions', 'tabs', 'topSites'];

async function perms(): Promise<void> {
  const got = ((await chrome.permissions.getAll().catch(() => null))?.permissions ?? []).filter((p) => p in PERMS);
  $('permList').replaceChildren(...got.map((p) => li(PERMS[p], OPTIONAL.includes(p) ? 'You allowed this' : 'Needed', ...(OPTIONAL.includes(p)
    ? [node('button', { className: 'reset', type: 'button', textContent: 'Remove', onclick: () => void chrome.permissions.remove({ permissions: [p] })
      .then((ok) => (say('permNote', ok ? 'Removed. The widget asks again if you use it.' : 'Chrome kept that permission.'), perms())) })]
    : []))));
}

/** How many Weather and Exchange rate widgets this page has, from the panel. */
let counts: { weather?: number; fx?: number } = {};
/** Lists the parts that go online and whether each does now. */
function net(): void {
  const stop = offline(), here = (n?: number) => (stop ? 'Stopped: Offline is on' : n ? 'On this page' : 'Not on this page');
  $('netList').replaceChildren(
    li('Daily photo, from Wikimedia Commons', stop ? here() : app.s.potd ? 'Once a day' : 'Off'),
    li('Free photo browser, Wikimedia Commons', stop ? here() : 'Only while it is open'),
    li('Weather, from Open-Meteo', here(counts.weather)),
    li('Exchange rate, from open.er-api.com', here(counts.fx)),
  );
}

async function synced(): Promise<void> {
  const box = $('syncClearBox');
  box.hidden = !localOnly() || !(await chrome.storage.sync.getBytesInUse(null).catch(() => 0));
}

export function show(widgets: typeof counts): void {
  counts = widgets;
  off.checked = offline();
  loc.checked = localOnly();
  net();
  void perms();
  void synced();
}

off.addEventListener('change', () => {
  setFlag(OFFLINE, off.checked);
  net();
  app.apply();
});

loc.addEventListener('change', async () => {
  const want = loc.checked;
  loc.disabled = true;
  try {
    await moveTo(want);
    say('localNote', want ? 'Moved to this computer. Changes here no longer reach your other computers.' : 'Back in Chrome sync. Your other computers get these settings.');
  } catch (e) {
    loc.checked = !want;
    say('localNote', /QUOTA/.test(String(e)) ? 'Chrome sync has no room for all of it. Remove widgets or pages you do not use, then try again.' : 'That did not work, so nothing changed.');
  }
  loc.disabled = false;
  void synced();
  app.apply();
});

// Removing the synced copy takes a second press.
const clear = $<HTMLButtonElement>('syncClear');
clear.addEventListener('click', async () => {
  if (!clear.dataset.sure) {
    clear.dataset.sure = '1';
    clear.textContent = 'Press again';
    return;
  }
  delete clear.dataset.sure;
  clear.textContent = 'Remove it';
  await clearSynced().catch(() => {});
  say('localNote', 'Removed from Chrome sync. Other computers start fresh unless they are set to This computer only.');
  void synced();
});
