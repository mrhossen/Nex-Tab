// Popular sites: well-known sites in groups, most with a ready-made icon (a one-color drawing) and the site's
// color. Loaded with the bookmark form and the popular sites screen. The drawings are files in sites/, so a
// page only fetches the ones it shows.
import { SITES } from './data';

export interface Entry {
  name: string;
  /** Host, with a path for the few sites that need one. */
  host: string;
  /** The ready-made icon, a file in sites/: the name of a one-color drawing (without .svg), which comes with the
   *  site's color as #rrggbb, or the file name of the site's own logo (such as tinypng.png), which has no color. */
  si?: string;
  bg?: string;
}
export type Site = Entry & { si: string };

/** The groups in order, each with its sites. */
export const GROUPS: [string, Entry[]][] = [];
const byHost = new Map<string, Site>();
for (const line of SITES.split('\n')) {
  if (line[0] === '#') {
    GROUPS.push([line.slice(1), []]);
    continue;
  }
  const [host, si, hex, name] = line.split('|'), first = host.split('.')[0];
  const e: Entry = { name: name || first[0].toUpperCase() + first.slice(1), host };
  if (hex) byHost.set(host, Object.assign(e, { si: si || first, bg: '#' + hex }));
  else if (si) byHost.set(host, Object.assign(e, { si }));
  GROUPS[GROUPS.length - 1][1].push(e);
}

/** The ready-made icon for an address, if its site has one. m.youtube.com counts as youtube.com. */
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
