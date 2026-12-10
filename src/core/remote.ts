// Reading the stored items and following changes to them from other tabs and devices (or, with This computer only
// on, from other tabs on this computer). It waits until after the first frame: later.ts passes it on.
import { area, hasSync, pending, stable, where, written } from './store';

/** The items core/store.ts keeps. chrome.storage.local also holds uploaded icons and widgets' copies, which stay apart. */
export const OURS = /^(settings|pages|layout|dock|wl|ev|ctheme|themes|set\d+|[fwp]_[\w-]+)$/;
export const ours = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => OURS.test(k)));

export async function loadAll(): Promise<Record<string, unknown> | null> {
  if (!hasSync()) return null;
  try {
    return ours(await area().get(null));
  } catch {
    return null;
  }
}

export function onRemoteChange(fn: (changes: Record<string, unknown>) => void): void {
  if (!hasSync()) return;
  chrome.storage.onChanged.addListener((changes, from) => {
    if (from !== where()) return;
    const out: Record<string, unknown> = {};
    for (const [k, c] of Object.entries(changes)) {
      if (!OURS.test(k)) continue;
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

