// The dock: a Mac-style shelf at the bottom (or top) of the page with its own short list of bookmarks.
// Its icons are bookmark tiles, so shape, color, site icons and your own icons all carry over.
// Loads only when the dock is on.
import './dock.css';
import { $, app, stage } from '../app';
import { MAX_BOOKMARKS } from '../core/bookmarks';
import { CHOICES } from '../core/settings';
import { loadEditor } from '../lazy';

stage.insertAdjacentHTML(
  'beforeend',
  '<nav class="dock-zone" id="dockZone" aria-label="Dock" hidden><div class="dock surface" id="dockBox"><ul class="tiles dock-list" id="dockList"></ul>' +
    '<span class="dock-hint" id="dockHint">Drag bookmarks here</span><span class="dock-sep" aria-hidden="true"></span>' +
    '<button type="button" class="dock-add" id="dockAdd" aria-label="Add to dock" title="Add to dock"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M9 4v10M4 9h10"/></svg></button></div></nav>',
);
const zone = $('dockZone'), dock = $('dockBox'), ul = $('dockList');
$('dockAdd').addEventListener('click', () => void loadEditor().then((m) => m.openEditor(-1, undefined, 'dock')));
app.bindList(dock, 'dock');
// A bookmark dragged from the grid lights the dock up, and a hidden dock comes up to take it.
dock.addEventListener('dragover', () => dock.classList.toggle('drop', app.drag?.w === 'grid'));
dock.addEventListener('dragleave', () => dock.classList.remove('drop'));
document.addEventListener('dragstart', () => stage.toggleAttribute('data-dock-peek', true));
['drop', 'dragend'].forEach((t) =>
  document.addEventListener(t, () => {
    dock.classList.remove('drop');
    stage.removeAttribute('data-dock-peek');
  }),
);

export function render(): void {
  const s = app.s, list = app.dock;
  zone.hidden = !s.dock;
  if (!s.dock) return;
  const shape = s.dockShape !== 'match' ? s.dockShape : s.bmShape === 'pill' ? 'circle' : s.bmShape;
  ul.dataset.shape = dock.dataset.shape = shape;
  ul.dataset.fill = s.dockFill === 'match' ? s.bmFill : s.dockFill;
  dock.dataset.shelf = s.dockShelf;
  dock.toggleAttribute('data-mag', s.dockMag);
  dock.style.setProperty('--n', String(list.length + 1));
  ul.replaceChildren(...list.map((b, i) => app.tile(b, i, 'dock')));
  $('dockHint').hidden = list.length > 0;
  $('dockAdd').hidden = list.length >= MAX_BOOKMARKS;
}

/* The Dock options in the Bookmarks tab. The panel keeps them in step with the settings. */
const seg = (key: 'dockPos' | 'dockSize' | 'dockShelf' | 'dockShape' | 'dockFill', label: string) =>
  `<div class="group"><div class="group-label">${label}</div><div class="seg" role="radiogroup" aria-label="${label}">` +
  CHOICES[key].map(([v, l]) => `<input type="radio" name="set-${key}" id="set-${key}-${v}" value="${v}" data-key="${key}"><label for="set-${key}-${v}">${l}</label>`).join('') + '</div></div>';
const sw = (key: string, label: string) =>
  `<div class="group"><div class="row"><label class="group-label" for="${key}">${label}</label><span class="switch"><input type="checkbox" id="${key}" data-key="${key}"><span></span></span></div></div>`;
export function mountPanel(): void {
  const box = $('dockOpts');
  if (box.childElementCount) return;
  box.innerHTML = seg('dockPos', 'Position') + seg('dockSize', 'Size') + seg('dockShelf', 'Shelf') + seg('dockShape', 'Icon shape') + seg('dockFill', 'Icon color') +
    sw('dockMag', 'Magnify on hover') + sw('dockHide', 'Hide until the pointer reaches the edge');
  box.querySelectorAll<HTMLInputElement>('input').forEach((el) => {
    const v = String(app.s[el.dataset.key as 'dockSize']);
    if (el.type === 'radio') el.checked = el.value === v;
    else el.checked = v === 'true';
  });
  render();
}
