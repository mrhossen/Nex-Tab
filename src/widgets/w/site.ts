// A site's icon and link, shared by Recently closed tabs, Most visited and the Reading list.
import { app } from '../../app';
import { hostOf, hueOf } from '../../core/bookmarks';
import { faviconUrl, isRealIcon } from '../../core/favicon';
import { mk } from '../kit';

export { hostOf };
/** Chrome's own icon for the site, or a colored letter when Chrome has none. */
export function siteIcon(url: string, name: string, cls = ''): HTMLElement {
  const host = hostOf(url), ic = mk('span', 'nw-ic' + cls, ((name || host)[0] || '?').toUpperCase());
  ic.style.setProperty('--hue', String(hueOf(host)));
  if (app.s.bmIcon === 'site' && /^https?:/.test(url)) {
    const img = Object.assign(mk('img'), { src: faviconUrl(url), alt: '', hidden: true });
    ic.append(img);
    void isRealIcon(img).then((real) => {
      if (!real) return img.remove();
      img.hidden = false;
      ic.firstChild!.remove();
      ic.classList.add('img');
    });
  }
  return ic;
}
export function siteLink(url: string, name: string, cls: string, ...kids: (Node | string | false | null)[]): HTMLAnchorElement {
  const a = mk('a', cls, ...kids);
  a.href = url;
  a.title = name ? `${name}\n${url}` : url;
  if (app.s.openIn === 'new') a.target = '_blank';
  return a;
}
/** Whether this tab may use a Chrome permission it asks for only when the widget is added. */
export const allowed = (permissions: chrome.permissions.Permissions["permissions"]) => chrome.permissions.contains({ permissions }).catch(() => false);
