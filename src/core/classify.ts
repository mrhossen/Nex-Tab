// Address or search? One pure function, pinned down by tests/unit/classify.test.ts.
// Text with no spaces is an address when it has a scheme, is localhost, is an IPv4 address,
// or ends in a dot followed by a known domain ending. Everything else is a search.

export type Hit =
  | { kind: 'address'; url: string }
  | { kind: 'search'; text: string }
  | { kind: 'site'; name: string; host: string; text: string; url: string };

const TLD =
  'com|org|net|io|dev|app|ai|co|edu|gov|mil|int|me|info|biz|xyz|tech|bd|uk|us|de|in|ca|au|jp|fr|nl|br|it|es|se|no|fi|dk|pl|cz|ch|at|be|ie|nz|sg|hk|tw|kr|cn|ru|ua|tr|il|za|mx|ar|cl|pk|id|my|th|vn|ph|eu|tv|gg|so|sh|to|ly|cc|fm|im|is|ws|la|page|site|online|store|shop|blog|cloud|design|studio|news|live|local|test|localhost|wiki|art|fun|space|work|world|club|link|top|one|run|zone|email|tools|digital|media|network|systems|software|codes|chat|social|land';
const HOST = new RegExp(
  `^(localhost|(\\d{1,3}\\.){3}\\d{1,3}|([a-z0-9]([a-z0-9-]*[a-z0-9])?\\.)+(${TLD}))(:\\d{1,5})?([/?#].*)?$`,
  'i',
);
const SCHEME = /^(https?|ftp|file|chrome|chrome-extension|edge|about|view-source|data):/i;

export function classify(raw: string): Hit | null {
  const t = raw.trim();
  if (!t) return null;
  if (/\s/.test(t)) return { kind: 'search', text: t };
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) {
    return SCHEME.test(t) ? { kind: 'address', url: t } : { kind: 'search', text: t };
  }
  if (/^(about|chrome):[a-z]/i.test(t)) return { kind: 'address', url: t };
  if (HOST.test(t)) {
    const ip = /^(\d{1,3}\.){3}\d{1,3}(?=$|[:/?#])/.exec(t);
    if (ip && ip[0].split('.').some((n) => Number(n) > 255)) return { kind: 'search', text: t };
    return { kind: 'address', url: (/^(localhost|\d)/i.test(t) ? 'http://' : 'https://') + t };
  }
  return { kind: 'search', text: t };
}

/** A web address a bookmark can hold, or null. */
export function webAddress(raw: string): string | null {
  const hit = classify(raw);
  if (!hit || hit.kind !== 'address' || !/^https?:\/\/[^/]/i.test(hit.url)) return null;
  try {
    return new URL(hit.url).href.replace(/\/$/, '');
  } catch {
    return null;
  }
}
