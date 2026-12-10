// The bar's own tools, loaded with the suggestions list when they are first used:
//   = and a sum or a unit change ("= 18% of 240", "5 kg in lb") shows the answer, and Enter copies it.
//   > and a word runs a command ("> dark", "> cover", "> page work"). Nothing leaves the computer.
import { $, app, showPage } from '../app';
import { setSettings } from '../save';
import { loadEditor, loadKeys, loadPanel, loadSites } from '../lazy';
import type { Pane } from '../ui/markup';
import { calc } from '../widgets/w/calc';

export type Tool = { n: string; m: string; run: () => void };
const panel = (to?: Pane) => () => void loadPanel().then((m) => m.togglePanel(true, to));
const flip = (k: 'dock' | 'zen' | 'bookmarks' | 'search' | 'greet') => () => setSettings({ [k]: !app.s[k] });
const onOff = (on: boolean) => (on ? 'Turn off' : 'Turn on');

/** Every command, with the words it answers to. Pages come from the page list. */
function commands(): [string, string, () => void][] {
  const s = app.s;
  return [
    ['dark', 'Switch to dark', () => setSettings({ scheme: 'dark' })],
    ['light', 'Switch to light', () => setSettings({ scheme: 'light' })],
    ['auto', 'Follow Chrome for light and dark', () => setSettings({ scheme: 'auto' })],
    ['glass', 'Use the Glass theme', () => setSettings({ theme: 'glass' })],
    ['minimal', 'Use the Minimal theme', () => setSettings({ theme: 'minimal' })],
    ['cover', 'Cover or show bookmarks and widgets', () => $('coverBtn').click()],
    ['add', 'Add a bookmark', () => void loadEditor().then((m) => m.openEditor(-1))],
    ['sites', 'Add from popular sites', () => void loadSites().then((m) => m.open('grid'))],
    ['dock', `${onOff(s.dock)} the dock`, flip('dock')],
    ['zen', `${onOff(s.zen)} zen mode`, flip('zen')],
    ['bookmarks', `${onOff(s.bookmarks)} bookmarks`, flip('bookmarks')],
    ['greeting', `${onOff(s.greet)} the welcome message`, flip('greet')],
    ['settings', 'Open settings', panel()],
    ['background', 'Change the background', panel('bg')],
    ['looks', 'Choose a ready-made look', panel('bg')],
    ['widgets', 'Add or change widgets', panel('widgets')],
    ['pages', 'Manage pages', panel('pages')],
    ['backup', 'Save or load a backup file', panel('more')],
    ['shortcuts', 'Show every shortcut', () => void loadKeys().then((m) => m.show())],
    ...app.pages.filter((p) => p.n !== s.set).map((p): [string, string, () => void] => [`page ${app.sets[p.n].name.toLowerCase()}`, `Go to ${app.sets[p.n].name}`, () => showPage(p.n)]),
  ];
}

const fmt = (v: number) => v.toLocaleString(undefined, { maximumFractionDigits: 6 });
/** What the bar's text asks for: the answer to a sum, or the commands that match. Empty when it is neither. */
export function tools(raw: string): { list: Tool[]; auto: boolean } {
  const q = raw.trim();
  if (q.startsWith('>')) {
    const k = q.slice(1).trim().toLowerCase();
    const list = commands()
      .filter(([w, say]) => !k || w.startsWith(k) || say.toLowerCase().includes(k))
      .sort(([a], [b]) => Number(!a.startsWith(k)) - Number(!b.startsWith(k)))
      .slice(0, 6)
      .map(([w, say, run]) => ({ n: '> ' + w, m: say, run }));
    return { list, auto: true };
  }
  // A sum shows its answer as you type. Only "=" makes Enter copy it; without it Enter still searches.
  const eq = q.startsWith('='), body = eq ? q.slice(1) : q;
  if (!eq && !/^[\d(.\-−+]/.test(body)) return { list: [], auto: false };
  const r = /[a-z]/i.test(body) || /[-+*/×÷^%x]/.test(body.replace(/^[-−+]/, '')) || eq ? calc(body) : null;
  if (!r) return { list: [], auto: false };
  const text = fmt(r.v) + (r.u ? ' ' + r.u : '');
  return { list: [{ n: '= ' + text, m: 'Enter copies the answer', run: () => void (navigator.clipboard?.writeText(fmt(r.v).replace(/,/g, '') + (r.u ? ' ' + r.u : '')) ?? Promise.reject()).then(() => answered(text, 'Copied.'), () => answered(text, '')) }], auto: eq };
}
/** After a copy, the bar holds the answer, ready for the next sum. */
function answered(text: string, note: string): void {
  const input = $<HTMLInputElement>('q');
  input.value = '= ' + text.replace(/,/g, '');
  $('result').textContent = note;
}
