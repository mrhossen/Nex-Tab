// The ready-made icons: one-color drawings for well-known sites, each with the site's color.
// Loaded with the bookmark form. The drawings are files in sites/, so a page only fetches the ones it shows.
import { SITES } from './data';

export interface Site {
  /** Name of the icon file in sites/, without .svg. */
  si: string;
  /** The site's color, as #rrggbb. */
  bg: string;
}
const byHost = new Map<string, Site>();
for (const line of SITES.split('\n')) {
  const [host, si, hex] = line.split(' ');
  byHost.set(host, { si: si || host.split('.')[0], bg: '#' + hex });
}

/** The ready-made icon for an address, if its site is in the list. m.youtube.com counts as youtube.com. */
export function siteOf(url: string): Site | undefined {
  let host: string;
  try {
    host = new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return;
  }
  for (;;) {
    const site = byHost.get(host);
    if (site || !host.includes('.')) return site;
    host = host.slice(host.indexOf('.') + 1);
  }
}
