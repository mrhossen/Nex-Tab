// The right-click menu on a bookmark or a folder, in the grid, the dock or a folder's card. Loads on first use.
import { listOf, node, stage, type Where } from '../app';
import { loadEditor, loadFolder } from '../lazy';

const menu = node('div', { className: 'cmenu surface', id: 'cmenu', role: 'menu' });
// A manual popover that closes itself: on Mac and Linux the menu opens while the right button is still down, and an
// auto popover would take the button's release as a press outside and close at once.
menu.popover = 'manual';
const hide = () => {
  if (menu.matches(':popover-open')) menu.hidePopover();
};
addEventListener('pointerdown', (e) => menu.contains(e.target as Node) || hide(), true);
addEventListener('blur', hide);
addEventListener('resize', hide);
stage.append(menu);
const css = document.createElement('style');
css.textContent =
  '.cmenu{position:fixed;inset:auto;margin:0;min-width:190px;padding:5px;border-radius:14px;color:var(--ink);font-size:13.5px}' +
  '.cmenu button{display:block;width:100%;padding:8px 12px;border:0;border-radius:9px;background:none;font:inherit;color:inherit;text-align:left;cursor:pointer}' +
  '.cmenu button:is(:hover,:focus-visible){background:var(--seg-track);outline:none}.cmenu .danger{color:oklch(.6 .2 25)}' +
  '.stage[data-theme="minimal"] .cmenu{box-shadow:0 2px 6px rgb(var(--shadow-rgb)/.08),0 18px 40px rgb(var(--shadow-rgb)/.18)}';
document.head.append(css);
let back: HTMLElement | null = null;

export function open(li: HTMLElement, where: Where, e: MouseEvent): void {
  const i = Number(li.dataset.i), b = listOf(where)[i];
  if (!b) return;
  back = li.querySelector<HTMLElement>('.tile');
  const fd = b.fd;
  const items: [string, () => void, string?][] = fd
    ? [
        ['Open', () => void loadFolder().then((m) => m.open(fd))],
        ['Open all in new tabs', () => void loadFolder().then((m) => m.openAll(fd))],
        ['Ungroup', () => void loadFolder().then((m) => m.ungroup(fd))],
      ]
    : [
        ['Open in a new tab', () => void chrome.tabs.create({ url: b.url, active: false })],
        ['Edit', () => void loadEditor().then((m) => m.openEditor(i, undefined, where))],
        ['Copy address', () => void navigator.clipboard?.writeText(b.url)],
        ['Remove', () => void loadEditor().then((m) => m.removeAt(where, i)), 'danger'],
      ];
  menu.replaceChildren(...items.map(([label, run, cls]) => {
    const btn = node('button', { type: 'button', textContent: label, className: cls ?? '' });
    btn.setAttribute('role', 'menuitem');
    btn.addEventListener('click', () => {
      back = null;
      hide();
      run();
    });
    return btn;
  }));
  // Inside an open card the menu must live in it, or the card's modal state would make it inert.
  (li.closest('dialog') ?? stage).append(menu);
  menu.showPopover();
  // At the pointer, or under the tile when the keyboard opened it. Always inside the window.
  const r = li.getBoundingClientRect(), keyed = !e.clientX && !e.clientY;
  const x = keyed ? r.left + r.width / 2 : e.clientX, y = keyed ? r.bottom : e.clientY;
  menu.style.left = Math.max(8, Math.min(x, innerWidth - menu.offsetWidth - 8)) + 'px';
  menu.style.top = Math.max(8, Math.min(y, innerHeight - menu.offsetHeight - 8)) + 'px';
  menu.querySelector('button')?.focus();
}
menu.addEventListener('keydown', (e) => {
  const all = [...menu.querySelectorAll('button')], at = all.indexOf(document.activeElement as HTMLButtonElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    all[(at + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus();
  } else if (e.key === 'Tab') e.preventDefault();
  else if (e.key === 'Escape') {
    // Only the menu closes, not an open folder card under it.
    e.preventDefault();
    e.stopPropagation();
    hide();
  }
});
menu.addEventListener('toggle', (e) => {
  if ((e as ToggleEvent).newState === 'closed' && back?.isConnected) back.focus();
});
