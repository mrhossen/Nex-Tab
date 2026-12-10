// The only widget code that goes online: Weather and Exchange rate. Each answer is kept on this computer
// (chrome.storage.local) with the time it came, so a tab asks again only when the copy is older than maxAge, and
// offline (or with Offline on, in Privacy) the last copy still shows. Only these hosts are used; the size check holds the list too.
import { offline } from '../../core/flags';
export { offline };

export const HOSTS = ['api.open-meteo.com', 'geocoding-api.open-meteo.com', 'open.er-api.com', 'cdn.jsdelivr.net', 'api.frankfurter.app'];

export interface Got<T> { v: T; t: number }
const local = () => chrome.storage.local;
const busy = new Map<string, Promise<Got<unknown> | null>>();
/** The kept copy, if any. */
export const kept = async <T>(key: string): Promise<Got<T> | null> => ((await local().get('wc_' + key))['wc_' + key] as Got<T> | undefined) ?? null;
/** Fresh enough, or fetched again. Gives the kept copy back if the network fails, and null if there is none. */
export async function getJSON<T>(key: string, url: string, maxAge: number, check: (j: unknown) => T | null): Promise<Got<T> | null> {
  const old = await kept<T>(key);
  if (old && Date.now() - old.t < maxAge) return old;
  if (!navigator.onLine || offline()) return old;
  if (!busy.has(key)) {
    busy.set(key, (async () => {
      try {
        if (!HOSTS.includes(new URL(url).hostname)) throw new Error('host');
        const r = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(10e3) });
        const v = r.ok ? check(await r.json()) : null;
        if (v === null) return old;
        const got = { v, t: Date.now() };
        await local().set({ ['wc_' + key]: got });
        return got;
      } catch {
        return old;
      } finally {
        busy.delete(key);
      }
    })());
  }
  return busy.get(key) as Promise<Got<T> | null>;
}
export const forget = (keys: string[]) => local().remove(keys.map((k) => 'wc_' + k));
export const ago = (t: number) => {
  const m = Math.round((Date.now() - t) / 6e4);
  return m < 2 ? 'Updated just now' : m < 60 ? `Updated ${m} min ago` : m < 2880 ? `Updated ${Math.round(m / 60)} h ago` : `Updated ${Math.round(m / 1440)} days ago`;
};
