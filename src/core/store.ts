// chrome.storage.sync is the source of truth. Writes are batched, so typing in a note or dragging a card
// stays well inside Chrome's limit of 120 sync writes a minute.
//   settings          one versioned object
//   set0, set1, set2  one object per bookmark set
//   wl                the ids of the widgets on the page, in stacking order
//   w_<id>            one object per widget: type, position, size and content

const pending = new Map<string, unknown>();
/** The last few values this page wrote per key, so their echoes are not mistaken for newer changes. */
const written = new Map<string, string[]>();
const removals = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
/** JSON with sorted keys, because Chrome may hand values back with their keys in another order. */
export const stable = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
const hasSync = (): boolean => typeof chrome !== 'undefined' && !!chrome.storage?.sync;

/** A save Chrome refused. Too many writes in a row: try again in a minute. Storage full: tell the person, once a tab. */
let told = false;
function failed(items: Record<string, unknown>, e: unknown): void {
  const msg = String((e as Error)?.message ?? e);
  console.warn('Nex Tab: could not save', msg);
  if (/PER_(MINUTE|HOUR)/.test(msg)) {
    for (const [k, v] of Object.entries(items)) if (!pending.has(k) && !removals.has(k)) pending.set(k, v);
    clearTimeout(timer);
    timer = setTimeout(flush, 60e3);
  } else if (/QUOTA_BYTES|MAX_ITEMS/.test(msg) && !told) {
    told = true;
    dispatchEvent(new CustomEvent('nexchrome:full'));
  }
}

export function flush(): void {
  clearTimeout(timer);
  timer = undefined;
  if (!hasSync()) return;
  if (pending.size) {
    const items = Object.fromEntries(pending);
    pending.clear();
    for (const [k, v] of Object.entries(items)) written.set(k, [...(written.get(k) ?? []).slice(-2), stable(v)]);
    chrome.storage.sync.set(items).catch((e) => failed(items, e));
  }
  if (removals.size) {
    const keys = [...removals];
    removals.clear();
    chrome.storage.sync.remove(keys).catch(() => {});
  }
}

/** Saves a value soon. `delay` groups quick changes, such as typing, into one write. */
export function put(key: string, value: unknown, delay = 250): void {
  removals.delete(key);
  pending.set(key, JSON.parse(JSON.stringify(value)));
  clearTimeout(timer);
  timer = setTimeout(flush, delay);
}

export function drop(key: string): void {
  pending.delete(key);
  removals.add(key);
  clearTimeout(timer);
  timer = setTimeout(flush, 250);
}

export async function loadAll(): Promise<Record<string, unknown> | null> {
  if (!hasSync()) return null;
  try {
    return await chrome.storage.sync.get(null);
  } catch {
    return null;
  }
}

export function onRemoteChange(fn: (changes: Record<string, unknown>) => void): void {
  if (!hasSync()) return;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    const out: Record<string, unknown> = {};
    for (const [k, c] of Object.entries(changes)) {
      // Our own writes come back here too. Skip any key with a newer local value still waiting.
      if (pending.has(k)) continue;
      const mine = written.get(k);
      const json = c.newValue === undefined ? '' : stable(c.newValue);
      if (mine && json && mine.includes(json)) {
        // Our own write. Anything older than it is history now.
        written.set(k, mine.slice(mine.indexOf(json) + 1));
        continue;
      }
      out[k] = c.newValue;
    }
    if (Object.keys(out).length) fn(out);
  });
}

addEventListener('pagehide', flush);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flush();
});

export function cache(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
}
