// Markup for the parts of the page that load on demand. Kept as strings so they cost nothing at first paint.
// The settings panel: a home list of the parts of the page, and one short screen for each. The Chrome theme builder's
// own markup comes with its code (ui/theme.ts). Each screen holds sections: a small title over a rounded card of rows.
import { CATS } from '../core/settings';

const sw = (id: string, label: string, key = id) =>
  `<div class="row"><label class="group-label" for="${id}">${label}</label><span class="switch"><input type="checkbox" id="${id}"${key ? ` data-key="${key}"` : ''}><span></span></span></div>`;
/** A choice. With pick, each option is a small drawing over its name. */
const seg = (key: string, label: string, pick = '') => `<div class="group-label">${label}</div><div class="${pick ? 'picks' : 'seg'}" data-seg="${key}" role="radiogroup" aria-label="${label}"></div>`;
const sect = (title: string, rows: string, attrs = '') => `<section class="sect"${attrs}>${title ? `<h3 class="sect-title">${title}</h3>` : ''}<div class="card">${rows}</div></section>`;
const item = (inner: string, attrs = '') => `<div class="group"${attrs}>${inner}</div>`;
const note = (text: string, attrs = '') => `<p class="note"${attrs}>${text}</p>`;
/** A line of words with a button. Without an id it is a Browse free photos button. */
const btn = (text: string, id: string, label: string) => `<div class="row"><span class="note">${text}</span><button class="reset" ${id ? `id="${id}"` : 'data-browse'} type="button">${label}</button></div>`;
const svg = (d: string, box = 20, cls = '') => `<svg${cls} width="${box - 2}" height="${box - 2}" viewBox="0 0 ${box} ${box}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const CHEV = svg('<path d="m7 4.5 4.5 4.5L7 13.5"/>', 18, ' class="chev"');
const X = svg('<path d="m5 5 8 8M13 5l-8 8"/>', 18);
/** The screens: id, title, the icon of its row on the home list, and the setting that turns the part on or off. */
type PaneId = 'bg' | 'greet' | 'search' | 'bookmarks' | 'dock' | 'widgets' | 'pages' | 'layout' | 'privacy' | 'more';
type Meta = readonly [title: string, icon: string, on?: string];
const PANES: Record<PaneId, Meta> = {
  bg: ['Background', '<rect x="3" y="4" width="14" height="12" rx="2.5"/><path d="m3.5 13.5 3.5-3.5 3 3 2.5-2.5 4 4"/>'],
  greet: ['Welcome message', '<path d="M3.5 4.5h13v9H9l-3.5 3v-3h-2z"/>', 'opGreet'],
  search: ['Search bar', '<circle cx="8.75" cy="8.75" r="5.25"/><path d="M12.8 12.8 16.5 16.5"/>', 'opSearch'],
  bookmarks: ['Bookmarks', '<path d="M5.75 3.25h8.5v13.5L10 13.6l-4.25 3.15Z"/>', 'opBm'],
  dock: ['Dock', '<rect x="3" y="10.5" width="14" height="6" rx="2.5"/><path d="M6.5 13.5h7" stroke-dasharray="0 3.5" stroke-width="2.2"/>', 'opDock'],
  widgets: ['Widgets', '<path d="M3.5 3.5h5v5h-5zM11.5 3.5h5v5h-5zM3.5 11.5h5v5h-5zM11.5 11.5h5v5h-5z"/>'],
  pages: ['Pages', '<rect x="6" y="3" width="11" height="11" rx="2.2"/><path d="M3.5 6.5v8a2.5 2.5 0 0 0 2.5 2.5h8"/>'],
  layout: ['Layout and size', '<rect x="3" y="3.5" width="14" height="13" rx="2.5"/><path d="M3 8h14M8.5 8v8.5"/>'],
  privacy: ['Privacy', '<path d="M10 2.75 4 5v4.5c0 3.6 2.5 6.6 6 7.75 3.5-1.15 6-4.15 6-7.75V5z"/><path d="m7.5 10 1.75 1.75L12.75 8.5"/>'],
  more: ['More', '<path d="M5 10h10" stroke-dasharray="0 5" stroke-width="2.6"/>'],
};
export type Pane = PaneId | 'home' | 'theme';
/** A row of the home list: it opens a screen, says what is set there, and can carry the part's on and off switch. */
const go = (id: PaneId) => {
  const [title, d, on] = PANES[id];
  return `<div class="go"><button class="go-b" id="go-${id}" type="button"><span class="go-i" id="ic-${id}">${svg(d)}</span><span class="go-t"><b>${title}</b><small id="sum-${id}"></small></span>${CHEV}</button>` +
    (on ? `<span class="switch"><input type="checkbox" id="${on}" data-key="${id}" aria-label="Show the ${title.toLowerCase()}"><span></span></span>` : '') + '</div>';
};
const pane = (id: PaneId | 'theme', html: string) => {
  const [title, , on]: Meta = id === 'theme' ? ['Theme builder', ''] : PANES[id];
  return `<div class="pane" id="pane-${id}" data-title="${title}"${on ? ` data-m="${id}"` : ''} hidden>${html}</div>`;
};
const RESET = '<button class="foot" type="button" data-reset>Reset this page</button>';

const HOME =
  sect('Look', item(seg('theme', 'Theme', '1')) + item(seg('scheme', 'Light or dark')) + go('bg')) +
  sect('On your page', go('greet') + go('search') + go('bookmarks') + go('dock') + go('widgets') + go('pages') + go('layout')) +
  sect('', go('privacy') + go('more'));

const BG =
  sect('Ready-made looks', item('<div class="looks" id="looks"></div>' + note('One press sets the theme, background and bookmark style. Bookmarks and widgets stay as they are.', ' id="looksNote" aria-live="polite"'))) +
  sect('', item(sw('pgLook', 'Only on this page', '') + note('This page keeps its own background and colors. The other pages share theirs.')), ' data-pg2') +
  sect('', item(note('Colors, scenes and photos come with the Glass theme.') + '<button class="cta" id="toGlass" type="button">Turn on Glass</button>' +
    note('Or <button class="linkish" id="wpMinimal" type="button">choose a photo</button> or <button class="linkish" data-browse type="button">browse free photos</button>.')), ' data-minimal-only') +
  '<div class="seg" role="radiogroup" aria-label="Kind of background" data-glass-only>' +
  [['c', 'Colors'], ['s', 'Scenes'], ['p', 'Photos']].map(([v, l]) => `<input type="radio" name="bgKind" id="bgKind-${v}" value="${v}"><label for="bgKind-${v}">${l}</label>`).join('') + '</div>' +
  sect('', item('<div class="bg-styles" id="bgStyles" role="radiogroup" aria-label="Background"></div>'), ' data-glass-only data-kind="c"') +
  sect('Palette',
    item('<div class="swatches" id="swatches" role="radiogroup" aria-label="Background colors"></div>') +
    item(sw('tod', 'Change colors through the day') + '<div class="seg tight" id="todTry" role="radiogroup" aria-label="Preview a time of day" hidden></div><p class="note" id="todNote"></p>'),
    ' data-glass-only data-palette-only data-kind="c"') +
  sect('', item('<div class="bg-styles" id="bgScenes" role="radiogroup" aria-label="Scenes"></div>' + note('Scenes are dark, so text turns light on them.')), ' data-glass-only data-kind="s"') +
  sect('',
    item('', ' id="wpBox"') +
    item(sw('photoTint', 'Match colors to photo') + note('Buttons, switches and the glass pick up the main color of your photo.'), ' data-glass-only data-photo-only') +
    item(btn('Free photos from Wikimedia Commons, in 12 categories. Nothing is downloaded until you open them.', '', 'Browse free photos')) +
    item('<div class="row"><label class="group-label" for="daily">Daily photo</label><select class="mini" id="daily"><option value="off">Off<option value="potd">Picture of the day' + CATS.map(([v, n]) => `<option value="${v}">${n}`).join('') + '</select></div>' +
      note('A new photo each day from Wikimedia Commons: its picture of the day, or one from a category. The camera in the corner shows its credit. Choosing one downloads it from Wikimedia, which sees your IP address.')),
    ' data-glass-only data-kind="p"') +
  sect('Glass',
    item(seg('strength', 'Glass strength')) +
    item('<label class="group-label" for="dim">Dim the background <output id="dimOut" for="dim">15%</output></label><input type="range" id="dim" min="0" max="60" step="1" value="15" data-key="dim">' + note('Fades the background so text stays readable.')),
    ' data-glass-only') + RESET;

const GREET =
  note('Says good morning, good afternoon, good evening or good night above the search bar.') +
  sect('',
    item('<label class="group-label" for="greetName">Your name <span class="opt">Optional</span></label><input class="mini" id="greetName" type="text" maxlength="24" placeholder="Your name" autocomplete="off" data-key="name" data-text>') +
    item('<label class="group-label" for="greetSize">Text size <output id="greetSizeOut" for="greetSize">100%</output></label><input type="range" id="greetSize" min="60" max="200" step="5" value="100" data-key="greetSize">') +
    item('<div class="group-label">Font</div><div class="fonts" data-seg="greetFont" role="radiogroup" aria-label="Font"></div>' + note('Fonts come with Nex Tab, so nothing is downloaded from the web.'))) +
  sect('', item(sw('cardGreet', 'Show on a card'))) + RESET;

const SEARCH =
  sect('',
    item(sw('suggest', 'Suggest my links as I type') + note('Lists your bookmarks, dock, project links and reading list that match. Arrow keys pick one.')) +
    item(seg('openIn', 'Open links in'))) +
  '<details class="adv"><summary>Advanced</summary>' +
  sect('', item(sw('focusBar', 'Put the cursor in the bar on a new tab') + note("Experimental. Chrome puts the cursor in its own address bar on a new tab. This reloads the page once so the cursor lands here instead, and the address bar then shows this page's address."))) +
  '</details>' + RESET;

const BOOKMARKS =
  note('Up to 12 sites you add yourself. Use + at the bottom left to add one, and hover a tile to edit or remove it.') +
  sect('', item(btn('Well-known sites, ready to add.', 'bmSites', 'Popular sites')) +
    item(btn("Bring in bookmarks you exported from Chrome or another browser, as an .html file.", 'bmImport', 'Import file') +
      '<input type="file" id="bmImportFile" accept=".html,.htm,text/html" hidden><div id="bmImportList"></div>')) +
  sect('Look',
    item(seg('bmShape', 'Shape', '1')) + item(seg('bmSize', 'Size')) + item(seg('bmCols', 'Per row'), ' id="bmColsBox"') + item(seg('bmFill', 'Tile color', '1')) +
    item(seg('bmIcon', 'Icon') + note("Site icon shows each website's own icon, and falls back to the letter when there is none.")) +
    item(sw('bmLabels', 'Show names'))) +
  sect('More', item(sw('numKeys', 'Open with keys 1 to 9') + note('Hold Shift to see the numbers.')) + item(sw('cardBm', 'Show on a card'))) + RESET;

const WIDGETS =
  sect('',
    item('<button class="cta" id="wGal" type="button">Add a widget</button>' + note('See every widget in each shape and look before you add it.')) +
    item('<div class="group-label">Room on the page <output id="wRoomOut"></output></div><div class="meter"><i id="wRoom"></i></div>' + note('Drag a widget to move it. Its round button changes its size, design, style and color.')) +
    item(btn('Moves every widget to the first free spot from the top right.', 'wTidy', 'Tidy up'), ' id="wLayout"'));

const PAGES =
  sect('Your pages',
    item(seg('pgMarks', 'Show pages as'), ' data-pg2') +
    item('<ol class="pg-list" id="pgList"></ol>', ' data-pg2') +
    item(btn('Each page has its own bookmarks, widgets and layout. The dock is shared, and so is the background unless a page has its own.', 'pgAdd', 'Add a page'))) +
  sect('Page bar', item(seg('pgBack', 'Bar background')) + item(seg('pgSide', 'Side')) + item(sw('pgHide', 'Hide the bar until the pointer is near')), ' data-pg2') +
  sect('Switching', item(sw('pgScroll', 'Scroll to change page')) + item(seg('pgOpen', 'New tab opens on')), ' data-pg2');

const LAYOUT =
  sect('Where things sit',
    item(seg('layout', 'Layout', '1') + note('Where the welcome message, the search bar and the bookmarks sit. Custom is your own arrangement.')) +
    item(btn('Move, resize or hide each part of the page yourself.', 'arrOpen', 'Arrange the page'))) +
  sect('Page size', item(seg('pageSize', 'Page size') + note('Makes the welcome message, search bar and bookmarks bigger. Auto grows them on large screens.'))) +
  sect('Calm', item(sw('zen', 'Zen mode') + note('Hides everything except the background until you move the mouse or press a key.'))) + RESET;

/** A switch for a choice about this computer only. It has no data-key, so it is not a synced setting. */
const own = (id: string, label: string) => `<div class="row"><label class="group-label" for="${id}">${label}</label><span class="switch"><input type="checkbox" id="${id}"><span></span></span></div>`;
const PRIVACY =
  note('What Nex Tab keeps, where it keeps it, and when it goes online. Nex Tab has no server: nothing is ever sent to us.') +
  sect('Going online',
    item(own('offline', 'Offline') + note('Nothing on this computer goes online. Daily photo, Weather and Exchange rate keep their last copy, and the photo browser stays closed.')) +
    item('<ul class="plist" id="netList"></ul>')) +
  sect('Where your things are kept',
    item(own('localOnly', 'This computer only') + note('Settings, bookmarks and widgets stay on this computer instead of going through Chrome sync to your other computers. Photos and uploaded icons always stay here.', ' id="localNote" aria-live="polite"')) +
    item(btn('Nex Tab still has a copy in Chrome sync. Your other computers keep using it.', 'syncClear', 'Remove it'), ' id="syncClearBox" hidden')) +
  sect('Permissions', item('<ul class="plist" id="permList"></ul>' + note('', ' id="permNote" aria-live="polite"'))) +
  sect('Never', item(note('No ads, no tracking, no accounts and no background worker. Nex Tab cannot see the pages you visit or your browsing history, unless you allow a widget that asks.')));

const MORE =
  sect('Share this look', item(
    '<div class="row"><input class="mini grow" id="lookCode" type="text" readonly aria-label="Your look code"><button class="reset" id="lookCopy" type="button">Copy</button></div>' +
    '<div class="row"><input class="mini grow" id="lookIn" type="text" placeholder="Paste a code" aria-label="Paste a look code" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="reset" id="lookApply" type="button">Apply</button></div>' +
    note('The code holds your theme, background and bookmark style. It leaves out your bookmarks and photos.', ' id="lookNote" aria-live="polite"'))) +
  sect('Backup', item(
    '<div class="row start"><button class="reset" id="backupExport" type="button">Export file</button><button class="reset" id="backupImport" type="button">Import file</button></div><input type="file" id="backupInput" accept="application/json,.json" hidden>' +
    '<div class="row"><label class="group-label" for="backupPhotos">Include photos</label><span class="switch"><input type="checkbox" id="backupPhotos"><span></span></span></div>' +
    note('One file with your settings, bookmarks, widgets and Chrome theme. Uploaded icons are included. Photos make it a few MB, so they are left out unless you include them.', ' id="backupNote" aria-live="polite"'))) +
  sect('Chrome window', item(btn("Colors Chrome's own frame, tabs and toolbar to match this page.", 'ctOpen', 'Theme builder'))) +
  sect('Storage', item(note('', ' id="storeUse"'))) +
  sect('Start over', item(btn('Puts every setting back to how it started. Your bookmarks and widgets stay.', 'reset', 'Reset all settings')));

export const PANEL_HTML =
  '<aside class="panel surface" id="panel" aria-label="Settings"><div class="panel-head">' +
  `<button class="icon-btn" id="setBack" type="button" aria-label="Back" hidden>${svg('<path d="M11 4.5 6.5 9l4.5 4.5"/>', 18)}</button><h2 id="setTitle">Settings</h2>` +
  '<span class="switch" id="setOnBox" hidden><input type="checkbox" id="setOn"><span></span></span>' +
  `<button class="icon-btn" id="closePanel" type="button" aria-label="Close settings">${X}</button></div>` +
  '<input class="mini find" id="setFind" type="search" placeholder="Find a setting" aria-label="Find a setting" autocomplete="off" spellcheck="false"><p class="note find-none" id="findNone" hidden>No setting matches that.</p><div class="panel-body" id="setBody">' +
  `<div class="pane" id="pane-home">${HOME}</div>` +
  pane('bg', BG) + pane('greet', GREET) + pane('search', SEARCH) + pane('bookmarks', BOOKMARKS) + pane('dock', note('A shelf with its own bookmarks. Drag a bookmark onto it, or edit one and pick Move to, Dock.') + '<div id="dockOpts"></div>' + RESET) + pane('widgets', WIDGETS) +
  pane('pages', PAGES) + pane('layout', LAYOUT) + pane('privacy', PRIVACY) + pane('more', MORE) + pane('theme', '') +
  '</div><div class="undo" id="setUndo" role="status" hidden><span id="setUndoTx"></span><button class="linkish" id="setUndoBtn" type="button">Undo</button></div></aside>';

export const EDITOR_HTML = `<dialog class="editor surface" id="editor" aria-labelledby="editorTitle"> <form id="editorForm" novalidate> <div class="ed-head"><h2 id="editorTitle">Add bookmark</h2><button type="button" class="btn btn-quiet" id="bmPop">Popular sites</button></div> <label class="field" for="bmName">Name <input id="bmName" type="text" maxlength="24" placeholder="GitHub" autocomplete="off"> </label> <label class="field" for="bmUrl">Address <input id="bmUrl" type="text" inputmode="url" placeholder="github.com" autocomplete="off" autocapitalize="off" spellcheck="false"> </label> <div class="field"> <span id="bmIconLabel">Icon</span> <div class="icon-row" role="group" aria-labelledby="bmIconLabel"> <span class="icon-prev" id="bmIconPrev" aria-hidden="true"></span> <button type="button" class="btn" id="bmIconPick">Upload icon</button> <button type="button" class="btn btn-quiet" id="bmIconLib" hidden>Ready-made icon</button> <button type="button" class="btn btn-quiet" id="bmIconClear" hidden>Use site icon</button> </div> <input type="file" id="bmIconFile" accept="image/*" hidden> <p class="note" id="bmIconNote">Optional. A square image looks best. It stays on this computer.</p> </div> <div class="field"> <span id="bmBgLabel">Background color</span> <div class="bg-row" id="bmBgRow" role="radiogroup" aria-labelledby="bmBgLabel"></div> </div> <div class="field"> <label class="size-label" for="bmScale">Icon size <output id="bmScaleOut" for="bmScale">100%</output></label> <input type="range" id="bmScale" min="50" max="150" step="10" value="100"> </div> <label class="field" for="bmKey">Shortcut (optional) <input id="bmKey" type="text" maxlength="8" placeholder="gh" autocomplete="off" autocapitalize="off" spellcheck="false"> </label> <p class="note">Type the shortcut and some words in the search bar, such as <strong>gh react</strong>, to search that site.</p> <p class="error" id="bmError" aria-live="polite"></p> <div class="editor-actions"> <button type="button" class="btn btn-danger" id="bmRemove" aria-label="Remove" title="Remove" hidden>${svg('<path d="M4 6h12M8 6V4h4v2M5.5 6l.7 10h7.6l.7-10M8.5 9v4M11.5 9v4"/>')}</button> <select class="btn btn-quiet" id="bmPage" aria-label="Move to" hidden></select> <span class="spacer"></span> <button type="button" class="btn" id="bmCancel">Cancel</button> <button type="submit" class="btn btn-primary" id="bmSave">Save</button> </div> </form> </dialog>`;
