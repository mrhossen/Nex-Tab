// Markup for the parts of the page that load on demand. Kept as strings so they cost nothing at first paint.
// The settings panel, in six tabs. The Theme tab's own markup comes with its code (ui/theme.ts). Each tab holds sections: a small title over a rounded card of rows.
import { CATS } from '../core/settings';

const sw = (id: string, label: string, key = id) =>
  `<div class="row"><label class="group-label" for="${id}">${label}</label><span class="switch"><input type="checkbox" id="${id}" data-key="${key}"><span></span></span></div>`;
const seg = (key: string, label: string) => `<div class="group-label">${label}</div><div class="seg" data-seg="${key}" role="radiogroup" aria-label="${label}"></div>`;
const sect = (title: string, rows: string, attrs = '') => `<section class="sect"${attrs}><h3 class="sect-title">${title}</h3><div class="card">${rows}</div></section>`;
const item = (inner: string, attrs = '') => `<div class="group"${attrs}>${inner}</div>`;
const note = (text: string, attrs = '') => `<p class="note"${attrs}>${text}</p>`;
const icon = (d: string) => `<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
export const TABS = [
  ['look', 'Look', icon('<circle cx="9" cy="9" r="6.5"/><path d="M9 2.5a6.5 6.5 0 0 0 0 13z" fill="currentColor"/>')],
  ['page', 'Page', icon('<rect x="2.5" y="3.5" width="13" height="11" rx="2.5"/><path d="M5.5 7.5h7"/>')],
  ['bookmarks', 'Bookmarks', icon('<path d="M5 2.75h8v12.5l-4-3-4 3z"/>')],
  ['widgets', 'Widgets', icon('<rect x="2.75" y="2.75" width="5" height="5" rx="1.4"/><rect x="10.25" y="2.75" width="5" height="5" rx="1.4"/><rect x="2.75" y="10.25" width="5" height="5" rx="1.4"/><rect x="10.25" y="10.25" width="5" height="5" rx="1.4"/>')],
  ['theme', 'Theme', icon('<rect x="2.5" y="3" width="13" height="12" rx="2.5"/><path d="M2.5 7h13"/><path d="M5 5h.01M7 5h.01"/>')],
  ['more', 'More', icon('<circle cx="4" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="14" cy="9" r="1.1" fill="currentColor"/>')],
] as const;
export type Tab = (typeof TABS)[number][0];
const pane = (id: Tab, html: string) => `<div class="pane" id="pane-${id}" role="tabpanel" aria-labelledby="tab-${id}" tabindex="0" hidden>${html}</div>`;

const LOOK =
  sect('Theme', item(seg('theme', 'Style')) + item(seg('scheme', 'Appearance'))) +
  note('Glass has backgrounds, scenes and photos. <button class="linkish" id="wpMinimal" type="button">Choose a photo</button> or <button class="linkish" data-browse type="button">browse free photos</button>', ' data-minimal-only') +
  sect('Background',
    item('<div class="bg-styles" id="bgStyles" role="radiogroup" aria-label="Background"></div>') +
    item('<p class="group-label">Scenes</p><div class="bg-styles" id="bgScenes" role="radiogroup" aria-label="Scenes"></div>' +
      note('Scenes are dark, so text turns light on them.')) +
    item('', ' id="wpBox" data-glass-only data-photo-only') +
    item(sw('photoTint', 'Match colors to photo') + note('Buttons, switches and the glass pick up the main color of your photo.'), ' data-glass-only data-photo-only') +
    item('<div class="row"><span class="note">Free photos from Wikimedia Commons, in 12 categories. Nothing is downloaded until you open them.</span><button class="reset" data-browse type="button">Browse free photos</button></div>') +
    item('<div class="row"><label class="group-label" for="daily">Daily photo</label><select class="mini" id="daily"><option value="off">Off<option value="potd">Picture of the day' + CATS.map(([v, n]) => `<option value="${v}">${n}`).join('') + '</select></div>' +
      note('A new photo each day from Wikimedia Commons: its picture of the day, or one from a category. The camera in the corner shows its credit. Choosing one downloads it from Wikimedia, which sees your IP address.')),
    ' data-glass-only') +
  sect('Colors',
    item('<div class="swatches" id="swatches" role="radiogroup" aria-label="Background colors"></div>') +
    item(sw('tod', 'Follow time of day') + '<div class="seg tight" id="todTry" role="radiogroup" aria-label="Preview a time of day" hidden></div><p class="note" id="todNote"></p>'),
    ' data-glass-only data-palette-only') +
  sect('Glass',
    item(seg('strength', 'Glass strength')) +
    item('<label class="group-label" for="dim">Wallpaper dimming <output id="dimOut" for="dim">15%</output></label><input type="range" id="dim" min="0" max="60" step="1" value="15" data-key="dim">' + note('Fades the wallpaper so text stays readable.')),
    ' data-glass-only');

const PAGE =
  sect('Pages',
    item('<div class="row"><span class="note">Each page has its own bookmarks, widgets and layout. The dock and the background are shared.</span><button class="reset" id="pgAdd" type="button">Add a page</button></div>') +
    '<div id="pgOpts" hidden><div class="group"><ol class="pg-list" id="pgList"></ol></div>' + item(seg('pgMarks', 'Marks')) + item(seg('pgBack', 'Backing')) + item(seg('pgSide', 'Side')) +
    item(sw('pgHide', 'Hide the bar until the pointer is near')) + item(sw('pgScroll', 'Scroll to change page')) + item(seg('pgOpen', 'New tab opens on')) + '</div>') +
  sect('Page layout',
    item(seg('layout', 'Layout') + note('Where the greeting, the search bar and the bookmarks sit. Custom is your own arrangement.')) +
    item('<div class="row"><span class="note">Move, resize or hide each part of the page.</span><button class="reset" id="arrOpen" type="button">Arrange the page</button></div>') +
    item(sw('cardGreet', 'Greeting on a card')) + item(sw('cardBm', 'Bookmarks on a card'))) +
  sect('On the page', item(sw('opGreet', 'Greeting', 'greet') + sw('opSearch', 'Search bar', 'search') + sw('opBm', 'Bookmarks', 'bookmarks') + sw('opDock', 'Dock', 'dock'))) +
  sect('Welcome message',
    item(sw('greetOn', 'Welcome message', 'greet') + note('Says good morning, good afternoon, good evening or good night above the search bar.')) +
    item('<label class="group-label" for="greetName">Your name <span class="opt">Optional</span></label><input class="mini" id="greetName" type="text" maxlength="24" placeholder="Your name" autocomplete="off" data-key="name" data-text>', ' id="greetNameBox"') +
    item('<label class="group-label" for="greetSize">Text size <output id="greetSizeOut" for="greetSize">100%</output></label><input type="range" id="greetSize" min="60" max="200" step="5" value="100" data-key="greetSize">', ' id="greetSizeBox"') +
    item('<div class="group-label">Font</div><div class="fonts" data-seg="greetFont" role="radiogroup" aria-label="Font"></div>' + note('Fonts come with Nex Tab, so nothing is downloaded from the web.'), ' id="greetFontBox"')) +
  sect('Size', item(seg('pageSize', 'Page size') + note('Makes the welcome message, search bar and bookmarks bigger. Auto grows them on large screens.'))) +
  sect('Search',
    item(sw('search', 'Search bar') + note('Turn it off for a page of just your bookmarks.')) +
    item(sw('suggest', 'Suggest your links') + note('As you type, lists your bookmarks, dock, project links and reading list that match. Arrow keys pick one.')) +
    item(seg('openIn', 'Open links in')) +
    item(sw('focusBar', 'Focus the search bar on new tab') + note("Experimental. Chrome puts the cursor in its own address bar on a new tab. This reloads the page once so the cursor lands here instead, and the address bar then shows this page's address."))) +
  sect('Calm', item(sw('zen', 'Zen mode') + note('Hides everything except the background until you move the mouse or press a key.')));

const BOOKMARKS =
  sect('Bookmarks', item(sw('bookmarks', 'Show bookmarks') + note('Up to 12 sites you add yourself. Use + at the bottom left to add one, and hover a tile to edit or remove it.'))) +
  sect('Style',
    item(seg('bmShape', 'Shape')) + item(seg('bmSize', 'Size')) + item(seg('bmCols', 'Columns'), ' id="bmColsBox"') + item(seg('bmFill', 'Color')) +
    item(seg('bmIcon', 'Icon') + note("Site icon shows each website's own icon, and falls back to the letter when there is none.")) +
    item(sw('bmLabels', 'Show names')),
    ' data-bm-only') +
  sect('Shortcuts',
    item(sw('numKeys', 'Number keys') + note('Press 1 to 9 to open a bookmark. Hold Shift to see the numbers.')),
    ' data-bm-only') +
  sect('Dock',
    item(sw('dock', 'Show dock') + note('A shelf at the bottom or top of the page with its own bookmarks. Drag a bookmark onto it, or use Move to dock when you edit one.')) +
    '<div id="dockOpts"></div>');

const WIDGETS =
  sect('Add a widget', item('<div class="row"><span class="note">See every widget in each shape and look before you add it.</span><button class="reset" id="wGal" type="button">Open gallery</button></div>') + item('<div class="w-adds" id="wAdds"></div><p class="note" id="wNote"></p>')) +
  sect('Layout', item('<div class="row"><span class="note">Moves every widget to the first free spot from the top right.</span><button class="reset" id="wTidy" type="button">Tidy up</button></div>'), ' id="wLayout"');

const MORE =
  sect('Share this look', item(
    '<div class="row"><input class="mini grow" id="lookCode" type="text" readonly aria-label="Your look code"><button class="reset" id="lookCopy" type="button">Copy</button></div>' +
    '<div class="row"><input class="mini grow" id="lookIn" type="text" placeholder="Paste a code" aria-label="Paste a look code" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="reset" id="lookApply" type="button">Apply</button></div>' +
    note('The code holds your theme, background and bookmark style. It leaves out your bookmarks and photos.', ' id="lookNote" aria-live="polite"'))) +
  sect('Backup', item(
    '<div class="row start"><button class="reset" id="backupExport" type="button">Export file</button><button class="reset" id="backupImport" type="button">Import file</button></div><input type="file" id="backupInput" accept="application/json,.json" hidden>' +
    '<div class="row"><label class="group-label" for="backupPhotos">Include photos</label><span class="switch"><input type="checkbox" id="backupPhotos"><span></span></span></div>' +
    note('One file with your settings, bookmarks, widgets and Chrome theme. Uploaded icons are included. Photos make it a few MB, so they are left out unless you include them.', ' id="backupNote" aria-live="polite"'))) +
  sect('Chrome window', item('<div class="row"><span class="note">Colors Chrome\'s own frame, tabs and toolbar to match this page.</span><button class="reset" id="ctOpen" type="button">Theme builder</button></div>')) +
  sect('Storage', item(note('', ' id="storeUse"'))) +
  sect('Start over', item('<div class="row"><span class="note">Puts every setting back to how it started. Your bookmarks and widgets stay.</span><button class="reset" id="reset" type="button">Reset</button></div>'));

export const PANEL_HTML =
  '<aside class="panel surface" id="panel" aria-label="Settings"><div class="panel-head"><h2>Settings</h2>' +
  '<button class="icon-btn" id="closePanel" type="button" aria-label="Close settings"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg></button></div>' +
  '<div class="tabs" role="tablist" aria-label="Settings sections">' +
  TABS.filter(([id]) => id !== 'theme').map(([id, label, svg]) => `<button class="tab" type="button" role="tab" id="tab-${id}" aria-controls="pane-${id}" aria-selected="false" tabindex="-1">${svg}<span>${label}</span></button>`).join('') +
  '</div><input class="mini find" id="setFind" type="search" placeholder="Find a setting" aria-label="Find a setting" autocomplete="off" spellcheck="false"><div class="panel-body">' +
  pane('look', LOOK) + pane('page', PAGE) + pane('bookmarks', BOOKMARKS) + pane('widgets', WIDGETS) + pane('theme', '') + pane('more', MORE) +
  '</div></aside>';

export const EDITOR_HTML = `<dialog class="editor surface" id="editor" aria-labelledby="editorTitle"> <form id="editorForm" novalidate> <h2 id="editorTitle">Add bookmark</h2> <label class="field" for="bmName">Name <input id="bmName" type="text" maxlength="24" placeholder="GitHub" autocomplete="off"> </label> <label class="field" for="bmUrl">Address <input id="bmUrl" type="text" inputmode="url" placeholder="github.com" autocomplete="off" autocapitalize="off" spellcheck="false"> </label> <div class="field"> <span id="bmIconLabel">Icon</span> <div class="icon-row" role="group" aria-labelledby="bmIconLabel"> <span class="icon-prev" id="bmIconPrev" aria-hidden="true"></span> <button type="button" class="btn" id="bmIconPick">Upload icon</button> <button type="button" class="btn btn-quiet" id="bmIconClear" hidden>Use site icon</button> </div> <input type="file" id="bmIconFile" accept="image/*" hidden> <p class="note" id="bmIconNote">Optional. A square image looks best. It stays on this computer.</p> </div> <div class="field"> <span id="bmBgLabel">Background color</span> <div class="bg-row" id="bmBgRow" role="radiogroup" aria-labelledby="bmBgLabel"></div> </div> <div class="field"> <label class="size-label" for="bmScale">Icon size <output id="bmScaleOut" for="bmScale">100%</output></label> <input type="range" id="bmScale" min="50" max="150" step="10" value="100"> </div> <label class="field" for="bmKey">Shortcut (optional) <input id="bmKey" type="text" maxlength="8" placeholder="gh" autocomplete="off" autocapitalize="off" spellcheck="false"> </label> <p class="note">Type the shortcut and some words in the search bar, such as <strong>gh react</strong>, to search that site.</p> <p class="error" id="bmError" aria-live="polite"></p> <div class="editor-actions"> <button type="button" class="btn btn-danger" id="bmRemove" hidden>Remove</button> <button type="button" class="btn btn-quiet" id="bmMove" hidden>Move to dock</button> <select class="btn btn-quiet" id="bmPage" aria-label="Move to page" hidden></select> <span class="spacer"></span> <button type="button" class="btn" id="bmCancel">Cancel</button> <button type="submit" class="btn btn-primary" id="bmSave">Save</button> </div> </form> </dialog>`;
