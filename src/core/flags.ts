// Two choices kept on this computer only (localStorage), never synced, because they are about this computer.
//   nx-offline  Offline: nothing goes online. Daily photo, the photo browser, Weather and Exchange rate keep their last copy.
//   nx-local    This computer only: settings, bookmarks and widgets are kept in chrome.storage.local, not Chrome sync.
const flag = (key: string) => {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
};
export const OFFLINE = 'nx-offline', LOCAL = 'nx-local';
export const offline = (): boolean => flag(OFFLINE);
export const localOnly = (): boolean => flag(LOCAL);
export function setFlag(key: string, on: boolean): void {
  try {
    if (on) localStorage.setItem(key, '1');
    else localStorage.removeItem(key);
  } catch {}
}
