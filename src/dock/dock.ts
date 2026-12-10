// The dock: a Mac-style shelf at the bottom (or top) of the page with its own short list of bookmarks.
// Its icons are bookmark tiles, so shape, color, site icons and your own icons all carry over.
// Loads only when the dock is on.
import './dock.css';
import { $, app, stage } from '../app';
import { setSettings } from '../save';
import { CHOICES } from '../core/settings';

stage.insertAdjacentHTML(
  'beforeend',
  '<nav class="dock-zone" id="dockZone" aria-label="Dock" hidden><div class="dock surface" id="dockBox"><ul class="tiles dock-list" id="dockList"></ul>' +
    '<span class="dock-hint" id="dockHint">Drag a bookmark here</span></div></nav>',
);
const zone = $('dockZone'), dock = $('dockBox'), ul = $('dockList');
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
  ul.dataset.shape = dock.dataset.shape = shapeOf();
  ul.dataset.fill = fillOf();
  dock.dataset.shelf = s.dockShelf;
  dock.toggleAttribute('data-mag', s.dockMag);
  dock.style.setProperty('--n', String(list.length));
  ul.replaceChildren(...list.map((b, i) => app.tile(b, i, 'dock')));
  $('dockHint').hidden = list.length > 0;
}
/** The icon shape and color on screen: the dock's own, or the bookmarks' when it follows them. */
const shapeOf = () => (app.s.dockShape !== 'match' ? app.s.dockShape : app.s.bmShape === 'pill' ? 'circle' : app.s.bmShape);
const fillOf = () => (app.s.dockFill === 'match' ? app.s.bmFill : app.s.dockFill);

/* The Dock screen in settings. The panel keeps its fields in step with the settings; the icon look is kept here. */
const seg = (key: 'dockPos' | 'dockSize' | 'dockShelf' | 'dockShape' | 'dockFill', label: string, pick = false) =>
  `<div class="group"><div class="group-label">${label}</div><div class="${pick ? 'picks' : 'seg'}" role="radiogroup" aria-label="${label}">` +
  CHOICES[key].map(([v, l]) => (v === 'match' ? '' : `<input type="radio" name="set-${key}" id="set-${key}-${v}" value="${v}" data-key="${key}"><label for="set-${key}-${v}">${pick ? `<i class="g g-${key} g-${v}"></i>` : ''}${l}</label>`)).join('') + '</div></div>';
const sw = (id: string, label: string, key = true) =>
  `<div class="group"><div class="row"><label class="group-label" for="${id}">${label}</label><span class="switch"><input type="checkbox" id="${id}"${key ? ` data-key="${id}"` : ''}><span></span></span></div></div>`;
const sect = (title: string, rows: string) => `<section class="sect"><h3 class="sect-title">${title}</h3><div class="card">${rows}</div></section>`;
export function mountPanel(): void {
  const box = $('dockOpts');
  if (box.childElementCount) return;
  box.innerHTML =
    sect('Shelf', seg('dockPos', 'Position') + seg('dockSize', 'Size') + seg('dockShelf', 'Background', true)) +
    sect('Icons', sw('dockSame', 'Same look as my bookmarks', false) + seg('dockShape', 'Icon shape') + seg('dockFill', 'Icon color')) +
    sect('Motion', sw('dockMag', 'Magnify on hover') + sw('dockHide', 'Hide until the pointer reaches the edge'));
  const same = $<HTMLInputElement>('dockSame');
  // Off: the dock keeps the look it has now, as its own.
  same.addEventListener('change', () => setSettings(same.checked ? { dockShape: 'match', dockFill: 'match' } : { dockShape: shapeOf(), dockFill: fillOf() }));
  const sync = () => {
    const s = app.s;
    box.querySelectorAll<HTMLInputElement>('input[data-key]').forEach((el) => {
      const k = el.dataset.key, v = String(k === 'dockShape' ? shapeOf() : k === 'dockFill' ? fillOf() : s[k as 'dockSize']);
      if (el.type === 'radio') el.checked = el.value === v;
      else el.checked = v === 'true';
    });
    same.checked = s.dockShape === 'match' && s.dockFill === 'match';
    box.querySelectorAll<HTMLElement>('.group:has([data-key="dockShape"], [data-key="dockFill"])').forEach((g) => (g.hidden = same.checked));
  };
  app.listeners.add(sync);
  sync();
  render();
}
