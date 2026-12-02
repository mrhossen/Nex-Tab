// Share your look: "NX1-" plus 13 characters for the look settings and one check character.
// It carries the theme, background and bookmark style. No bookmarks, no photo, no widgets.
import { BGS, CHOICES, type Settings } from './settings';

type LookKey = 'theme' | 'scheme' | 'strength' | 'bmShape' | 'bmSize' | 'bmFill' | 'bmIcon';
export type Look = Pick<Settings, LookKey | 'bg' | 'wall' | 'tod' | 'dim' | 'bmLabels'>;

const b36 = (n: number) => n.toString(36);
const at = (s: Settings, k: LookKey) => (CHOICES[k] as readonly (readonly [string, string])[]).findIndex(([v]) => v === s[k]);
const checkChar = (body: string) => b36([...body].reduce((sum, ch) => sum + ch.charCodeAt(0), 0) % 36);

export function encodeLook(s: Settings): string {
  const body =
    [at(s, 'theme'), at(s, 'scheme'), BGS.findIndex(([v]) => v === s.bg), Number(s.wall), s.tod ? 1 : 0, at(s, 'strength')].map(b36).join('') +
    b36(s.dim).padStart(2, '0') +
    [at(s, 'bmShape'), at(s, 'bmSize'), at(s, 'bmFill'), at(s, 'bmIcon'), s.bmLabels ? 1 : 0].map(b36).join('');
  return ('NX1-' + body + checkChar(body)).toUpperCase();
}

/** The look in a code, or null when the code is not valid. A bad code changes nothing. */
export function decodeLook(code: string): Look | null {
  const m = /^nx1-([0-9a-z]{13})([0-9a-z])$/.exec(String(code).trim().toLowerCase());
  if (!m || checkChar(m[1]) !== m[2]) return null;
  const n = (i: number) => parseInt(m[1][i], 36);
  const pick = <K extends LookKey>(k: K, i: number) => (CHOICES[k][n(i)] as readonly [string, string] | undefined)?.[0];
  const raw = {
    theme: pick('theme', 0), scheme: pick('scheme', 1), bg: BGS[n(2)]?.[0], wall: String(n(3)), tod: n(4), strength: pick('strength', 5),
    dim: parseInt(m[1].slice(6, 8), 36), bmShape: pick('bmShape', 8), bmSize: pick('bmSize', 9), bmFill: pick('bmFill', 10),
    bmIcon: pick('bmIcon', 11), bmLabels: n(12),
  };
  if (Object.values(raw).some((v) => v === undefined) || !/^([1-9]|1[0-2])$/.test(raw.wall) || raw.tod > 1 || raw.bmLabels > 1 || !(raw.dim >= 0 && raw.dim <= 60)) {
    return null;
  }
  return { ...raw, tod: raw.tod === 1, bmLabels: raw.bmLabels === 1 } as Look;
}
