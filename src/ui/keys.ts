// The shortcut sheet: every key on the page in one card. Opens with ? or "> shortcuts". Loads on first use.
import { $, stage } from '../app';

const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';
const alt = mod === '⌘' ? '⌘' : 'Alt';
const ROWS: [string, string][] = [
  ['/', 'Go to the search bar'],
  [`${mod} K`, 'Go to the search bar from anywhere'],
  ['Enter', 'Open the address or search'],
  [`${alt} Enter`, 'The same, in a new tab'],
  ['↑ ↓', 'Pick one of your links under the bar'],
  ['= 12% of 80', 'Work out a sum or a unit change; Enter copies it'],
  ['> dark', 'Run a command: dark, glass, cover, add, dock, page …'],
  ['gh react', "A bookmark's shortcut, then words, searches that site"],
  ['1 – 9', 'Open a bookmark (or folder) by its place'],
  ['Shift', 'Hold to see the numbers'],
  ['Alt ← →', 'Move the bookmark that has focus'],
  ['Right-click', 'Menu for a bookmark or folder'],
  [`${mod} V`, 'Paste a link anywhere to add it'],
  ['?', 'This sheet'],
  ['Esc', 'Close a card, the menu or settings'],
];

stage.insertAdjacentHTML(
  'beforeend',
  '<dialog class="keys surface" id="keys" aria-labelledby="keysTitle"><h2 id="keysTitle">Shortcuts</h2><dl class="keys-list" id="keysList"></dl>' +
    '<button type="button" class="keys-done" id="keysDone">Done</button></dialog>',
);
const dlg = $<HTMLDialogElement>('keys');
$('keysList').append(...ROWS.flatMap(([k, say]) => [Object.assign(document.createElement('dt'), { textContent: k }), Object.assign(document.createElement('dd'), { textContent: say })]));
$('keysDone').addEventListener('click', () => dlg.close());
dlg.addEventListener('click', (e) => e.target === dlg && dlg.close());
const css = document.createElement('style');
css.textContent =
  '.keys{width:min(460px,calc(100vw - 32px));padding:20px 22px 16px;border-radius:22px;color:var(--ink)}.keys::backdrop{background:rgb(0 0 0/.28)}' +
  '.keys h2{margin:0 0 12px;font-size:18px}.keys-list{display:grid;grid-template-columns:auto 1fr;gap:7px 14px;margin:0;font-size:13.5px;align-items:baseline}' +
  '.keys dt{justify-self:start;padding:2px 7px;border-radius:7px;background:var(--seg-track);font-weight:600;font-size:12.5px;white-space:nowrap}.keys dd{margin:0;color:var(--ink-muted)}' +
  '.keys-done{display:block;margin:14px 0 0 auto;height:34px;padding:0 14px;border:0;border-radius:10px;background:var(--accent);color:var(--on-acc);font:inherit;font-size:13px;font-weight:600}';
document.head.append(css);

export function show(): void {
  if (!dlg.open) dlg.showModal();
}
