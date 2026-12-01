// Going places. Searches go through chrome.search, which sends the text to the person's default search
// engine, as the Web Store requires. Addresses open with chrome.tabs, which needs no permission.
import type { Hit } from './classify';

export function openUrl(url: string, newTab: boolean): void {
  if (newTab) chrome.tabs.create({ url });
  else chrome.tabs.update({ url });
}

export function search(text: string, newTab: boolean): void {
  chrome.search.query({ text, disposition: newTab ? 'NEW_TAB' : 'CURRENT_TAB' });
}

export function go(hit: Hit, newTab: boolean): void {
  if (hit.kind === 'search') search(hit.text, newTab);
  else if (hit.kind === 'address') openUrl(hit.url, newTab);
  else if (hit.url) openUrl(hit.url, newTab);
  else search(`site:${hit.host} ${hit.text}`, newTab);
}
