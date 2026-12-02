// Markup for the parts of the page that load on demand. Kept as strings so they cost nothing at first paint.
// The settings panel, in five tabs. Each tab holds sections: a small title over a rounded card of rows.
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
  ['more', 'More', icon('<circle cx="4" cy="9" r="1.1" fill="currentColor"/><circle cx="9" cy="9" r="1.1" fill="currentColor"/><circle cx="14" cy="9" r="1.1" fill="currentColor"/>')],
] as const;
export type Tab = (typeof TABS)[number][0];
const pane = (id: Tab, html: string) => `<div class="pane" id="pane-${id}" role="tabpanel" aria-labelledby="tab-${id}" tabindex="0" hidden>${html}</div>`;

const LOOK =
  sect('Themes',
    item('<div class="presets" id="presets" role="group" aria-label="Built-in themes"></div>') +
    item('<p class="group-label">Your themes</p><div class="my-themes" id="myThemes"></div>' +
      '<div class="row start"><button class="reset" id="themeSave" type="button">Save current look</button><button class="reset" id="themeExport" type="button">Export</button><button class="reset" id="themeImport" type="button">Import</button></div>' +
      '<input type="file" id="themeInput" accept="application/json,.json" hidden>' +
      note('A theme holds the style, colors, background and bookmark look. Yours sync to your other computers.', ' id="themeNote" aria-live="polite"'))) +
  sect('Theme', item(seg('theme', 'Style')) + item(seg('scheme', 'Appearance')) + item(seg('tone', 'Tone'))) +
  sect('Your color',
    item('<div class="row"><label class="group-label" for="seedIn">Main color</label><span class="row tight"><input type="color" id="seedIn" value="#3157e0"><button class="reset" id="seedClear" type="button">Default</button></span></div>' +
      note('', ' id="seedNote" aria-live="polite"'))) +
  sect('Light and dark',
    item(sw('split', 'Different look in dark mode') + note('Pick one background and palette for light, and another for dark.')) +
    item('<div class="group-label">Editing the look for</div><div class="seg" id="editFor" role="radiogroup" aria-label="Editing the look for"></div>', ' id="editForBox" data-glass-only'),
    ' data-glass-only') +
  note('Pick Glass for backgrounds, colors and the frosted look.', ' data-minimal-only') +
  sect('Background',
    item('<div class="bg-styles" id="bgStyles" role="radiogroup" aria-label="Background"></div>') +
    item('<p class="group-label">Scenes</p><div class="bg-styles" id="bgScenes" role="radiogroup" aria-label="Scenes"></div>' +
      note('Scenes are dark, so text turns light on them.')) +
    item('<div class="row"><span class="note" id="photoNote">No photo yet.</span><button class="reset" id="photoBtn" type="button">Choose photo</button></div><input type="file" id="photoInput" accept="image/*" hidden>' +
      sw('photoTint', 'Match colors to photo') + note('Buttons, switches and the glass pick up the main color of your photo.'), ' data-glass-only data-photo-only'),
    ' data-glass-only') +
  sect('Colors',
    item('<div class="swatches" id="swatches" role="radiogroup" aria-label="Background colors"></div>') +
    item(sw('tod', 'Follow time of day') + '<div class="seg tight" id="todTry" role="radiogroup" aria-label="Preview a time of day" hidden></div><p class="note" id="todNote"></p>'),
    ' data-glass-only data-palette-only') +
  sect('Glass',
    item(seg('strength', 'Glass strength')) +
    item('<label class="group-label" for="dim">Wallpaper dimming <output id="dimOut" for="dim">15%</output></label><input type="range" id="dim" min="0" max="60" step="1" value="15" data-key="dim">' + note('Fades the wallpaper so text stays readable.')),
    ' data-glass-only') +
  sect('Window colors',
    item('<div class="row"><span class="note grow">Quick match: copy your main color, then in Chrome open Settings, Appearance, Customize Chrome and paste it as a custom color.</span><button class="reset" id="frameCopy" type="button">Copy color</button></div>') +
    item('<div class="row"><span class="note grow">Exact match: a small theme for the window frame, tabs and toolbar.</span><button class="reset" id="frameDownload" type="button">Download theme</button></div>' +
      note('Unzip it, open chrome://extensions, turn on Developer mode, choose Load unpacked and pick the nex-tab-theme folder. Chrome can only change the window from a theme, so download again after you change your look.', ' id="frameNote" aria-live="polite"')));

const PAGE =
  sect('Welcome message',
    item(sw('greetOn', 'Welcome message', 'greet') + note('Says good morning, good afternoon or good evening above the search bar.')) +
    item('<label class="group-label" for="greetName">Your name <span class="opt">Optional</span></label><input class="mini" id="greetName" type="text" maxlength="24" placeholder="Your name" autocomplete="off" data-key="name" data-text>', ' id="greetNameBox"') +
    item('<label class="group-label" for="greetSize">Text size <output id="greetSizeOut" for="greetSize">100%</output></label><input type="range" id="greetSize" min="60" max="200" step="5" value="100" data-key="greetSize">', ' id="greetSizeBox"') +
    item('<div class="group-label">Font</div><div class="fonts" data-seg="greetFont" role="radiogroup" aria-label="Font"></div>' + note('Fonts come with Nex Tab, so nothing is downloaded from the web.'), ' id="greetFontBox"')) +
  sect('Size', item(seg('pageSize', 'Page size') + note('Makes the welcome message, search bar and bookmarks bigger. Auto grows them on large screens.'))) +
  sect('Search',
    item(sw('search', 'Search bar') + note('Turn it off for a page of just your bookmarks.')) +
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
  sect('Shortcuts and sets',
    item(sw('numKeys', 'Number keys') + note('Press 1 to 9 to open a bookmark. Hold Shift to see the numbers.')) +
    item(seg('sets', 'Bookmark sets') + '<div class="set-names" id="setNames" hidden>' +
      [0, 1, 2].map((i) => `<input class="mini" id="setName${i}" type="text" maxlength="12" aria-label="Name of set ${i + 1}" autocomplete="off">`).join('') +
      '</div>' + note('Keep separate lists, such as Home and Work. Switch with the ← and → keys, or with the names under your bookmarks.')),
    ' data-bm-only');

const WIDGETS =
  sect('Add a widget', item('<div class="w-adds" id="wAdds"></div><p class="note" id="wNote"></p>')) +
  sect('Layout', item('<div class="row"><span class="note">Puts every widget back in a neat column at the side.</span><button class="reset" id="wTidy" type="button">Tidy up</button></div>'), ' id="wLayout"');

const MORE =
  sect('Share this look', item(
    '<div class="row"><input class="mini grow" id="lookCode" type="text" readonly aria-label="Your look code"><button class="reset" id="lookCopy" type="button">Copy</button></div>' +
    '<div class="row"><input class="mini grow" id="lookIn" type="text" placeholder="Paste a code" aria-label="Paste a look code" autocomplete="off" autocapitalize="off" spellcheck="false"><button class="reset" id="lookApply" type="button">Apply</button></div>' +
    note('The code holds your theme, background and bookmark style. It leaves out your own color, tone and bookmarks; use a theme file for those.', ' id="lookNote" aria-live="polite"'))) +
  sect('Backup', item(
    '<div class="row start"><button class="reset" id="backupExport" type="button">Export file</button><button class="reset" id="backupImport" type="button">Import file</button></div><input type="file" id="backupInput" accept="application/json,.json" hidden>' +
    note('One small file with your settings, bookmarks and widgets. Your photo and uploaded icons are not included.', ' id="backupNote" aria-live="polite"'))) +
  sect('Start over', item('<div class="row"><span class="note">Puts every setting back to how it started. Your bookmarks and widgets stay.</span><button class="reset" id="reset" type="button">Reset</button></div>'));

export const PANEL_HTML =
  '<aside class="panel surface" id="panel" aria-label="Settings"><div class="panel-head"><h2>Settings</h2><span class="spacer"></span>' +
  '<button class="icon-btn" id="studioBtn" type="button" aria-label="Open in the side panel" title="Open in the side panel"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="1.75" y="2.75" width="12.5" height="10.5" rx="2"/><path d="M9.75 2.75v10.5"/></svg></button>' +
  '<button class="icon-btn" id="closePanel" type="button" aria-label="Close settings"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8M12 4l-8 8"/></svg></button></div>' +
  '<div class="tabs" role="tablist" aria-label="Settings sections">' +
  TABS.map(([id, label, svg]) => `<button class="tab" type="button" role="tab" id="tab-${id}" aria-controls="pane-${id}" aria-selected="false" tabindex="-1">${svg}<span>${label}</span></button>`).join('') +
  '</div><div class="panel-body">' +
  pane('look', LOOK) + pane('page', PAGE) + pane('bookmarks', BOOKMARKS) + pane('widgets', WIDGETS) + pane('more', MORE) +
  '</div></aside>';

export const EDITOR_HTML = `<dialog class="editor surface" id="editor" aria-labelledby="editorTitle"> <form id="editorForm" novalidate> <h2 id="editorTitle">Add bookmark</h2> <label class="field" for="bmName">Name <input id="bmName" type="text" maxlength="24" placeholder="GitHub" autocomplete="off"> </label> <label class="field" for="bmUrl">Address <input id="bmUrl" type="text" inputmode="url" placeholder="github.com" autocomplete="off" autocapitalize="off" spellcheck="false"> </label> <div class="field"> <span id="bmIconLabel">Icon</span> <div class="icon-row" role="group" aria-labelledby="bmIconLabel"> <span class="icon-prev" id="bmIconPrev" aria-hidden="true"></span> <button type="button" class="btn" id="bmIconPick">Upload icon</button> <button type="button" class="btn btn-quiet" id="bmIconClear" hidden>Use site icon</button> </div> <input type="file" id="bmIconFile" accept="image/*" hidden> <p class="note" id="bmIconNote">Optional. A square image looks best. It stays on this computer.</p> </div> <div class="field"> <span id="bmBgLabel">Background color</span> <div class="bg-row" id="bmBgRow" role="radiogroup" aria-labelledby="bmBgLabel"></div> </div> <div class="field"> <label class="size-label" for="bmScale">Icon size <output id="bmScaleOut" for="bmScale">100%</output></label> <input type="range" id="bmScale" min="50" max="150" step="10" value="100"> </div> <label class="field" for="bmKey">Shortcut (optional) <input id="bmKey" type="text" maxlength="8" placeholder="gh" autocomplete="off" autocapitalize="off" spellcheck="false"> </label> <p class="note">Type the shortcut and some words in the search bar, such as <strong>gh react</strong>, to search that site.</p> <p class="error" id="bmError" aria-live="polite"></p> <div class="editor-actions"> <button type="button" class="btn btn-danger" id="bmRemove" hidden>Remove</button> <span class="spacer"></span> <button type="button" class="btn" id="bmCancel">Cancel</button> <button type="submit" class="btn btn-primary" id="bmSave">Save</button> </div> </form> </dialog>`;
