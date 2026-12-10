// Enforces the weight budget from the plan. Fails (exit 1) when any row is over.
//   First paint: the page, the first-paint script, and the scripts and styles the page links.
//   Everything:  every script, style and page in the build, including parts loaded on demand.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const FIRST_PAINT_BUDGET = 25 * 1024;
// Raised from 45 KB for the Daily photo choice and the photo browser's button (plan, Online photos; Rahat, 4 December 2026),
// then to 51 KB for 0.16.0: link suggestions in the bar, the first-run card, Find a setting and the storage meter (review, 5 December 2026).
// then to 53 KB for 0.17.0: the settings redesign, a home list and nine screens in place of tabs (plan, Settings redesign; Rahat, 9 December 2026).
// then to 54 KB for 0.18.0: ready-made site icons on a bookmark and in its form (Rahat, 9 December 2026).
// then to 57 KB for 0.20.0: folder tiles and their hooks, Cover and Undo, and later.js, which now holds what waits
// until after the first frame (plan, Next features, steps 1 to 6; Rahat, 10 December 2026),
// then to 58 KB for 0.24.0: per-page backgrounds and schedules, Import file, drop a link, and save.js, which takes the
// saving code out of the first paint file (plan, Next features, steps 22 to 24).
const TOTAL_BUDGET = 58 * 1024;
// Welcome message fonts are not code and load only when picked, one at a time, so each has its own limit.
const FONT_BUDGET = 40 * 1024;

const gz = (file) => gzipSync(readFileSync(join(DIST, file)), { level: 9 }).length;
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [relative(DIST, p)];
});

const files = walk(DIST);
// Scene drawings are art, not code, and load only when a scene is used, so they have their own limit.
const SCENES = 'scenes.css';
const SCENES_BUDGET = 8 * 1024;
// The Theme tab's builder makes Chrome theme files and loads only when that tab is opened, so it has its own limit.
const THEME = ['assets/theme.js', 'assets/theme.css'];
const THEME_BUDGET = 10 * 1024;
// The wallpaper (your photos and the daily photo) loads only with Glass on Photo or with the settings panel,
// so it has its own limit too (Rahat, 2 Dec 2026).
const WALLPAPER = ['assets/photo.js', 'assets/wallpaper.js', 'assets/wallpaper.css'];
const WALLPAPER_BUDGET = 8 * 1024;
// Free photos from Wikimedia Commons (plan, Online photos, steps 41 to 45). Three parts, each loaded only when used:
// the code that goes online, for a daily photo or the photo browser; the photo browser; and the lists of picked photos.
// The one place allowed to go online for photos is commons.js, and only to these hosts.
const NET_FILE = 'assets/commons.js';
const NET_HOSTS = new Set(['commons.wikimedia.org', 'upload.wikimedia.org', 'thumb.wikimedia.org']);
const NET_BUDGET = 2 * 1024;
// The frame (a list at the side, a bar and a grid) is shared with the popular sites screen and counted here.
const BROWSE = ['assets/browse.js', 'assets/browse.css', 'assets/frame.css'];
const BROWSE_BUDGET = 6 * 1024;
// One file of 24 file names for each category. They are data, not code, and each loads only when its category opens.
const LISTS = files.filter((f) => /^assets\/pl-[a-z]+\.js$/.test(f));
const LISTS_BUDGET = 10 * 1024;
const LIST_LIMIT = 1.2 * 1024;
// The dock loads only when it is on, so it has its own limit (plan, steps 21 and 22).
const DOCK = ['assets/dock.js', 'assets/dock.css'];
const DOCK_BUDGET = 4 * 1024;
// Widgets load only when one is on the page. They share one limit of 60 KB (Rahat, 3 Dec 2026): the frame and the
// pieces the faces share, then one file per widget (3.5 KB each, Project links 4.5 KB) and data files (5 KB each).
const WIDGETS = files.filter((f) => /^assets\/(widgets|kit|pics|gallery|ev|more|net|sun|site|w-[a-z]+|wd-[a-z]+)\.(js|css)$/.test(f));
// Raised to 84 KB for 0.23.0: the Timetable and Colors widgets, to-do lists and due dates, focus time and the Focus
// screen, and Save open tabs (plan, Next features, release 0.23.0; Rahat, 10 December 2026).
const WIDGETS_BUDGET = 84 * 1024;
// The one widget file allowed to go online (Weather and Exchange rate), and only to these hosts (plan, steps 32 and 35).
const W_NET_FILE = 'assets/net.js';
const W_NET_HOSTS = ['api.open-meteo.com', 'geocoding-api.open-meteo.com', 'open.er-api.com', 'cdn.jsdelivr.net', 'api.frankfurter.app'];
const widgetLimit = (f) => (/\/(pics|wd-)/.test(f) ? 5 : /w-links/.test(f) ? 4.5 : /\/w-/.test(f) ? 3.5 : 0) * 1024;
// Arrange the page loads only when it is opened; placing the parts is CSS in the main files (plan, steps 23 and 24).
const LAYOUT = ['assets/arrange.js', 'assets/arrange.css'];
const LAYOUT_BUDGET = 4 * 1024;
// The page bar loads only when there are two or more pages, and its icons only with Icons on. Both count in all code,
// and each has its own line too (plan, Pages, steps 38 to 40).
const PAGES = ['assets/pages.js', 'assets/pages.css'];
// Raised from 4 KB by Rahat on 3 December 2026, then from 5.5 KB for page icons in the settings list and the page slide (9 December 2026).
const PAGES_BUDGET = 6 * 1024;
const PG_ICONS = ['assets/pgicons.js'];
const PG_ICONS_BUDGET = 1.5 * 1024;
// Popular sites (plan, Popular sites library; Rahat, 9 December 2026). The list of sites is data and loads with the
// bookmark form or the popular sites screen; the screen loads only when it opens; and each ready-made icon is its
// own file in sites/, fetched only by a bookmark or a screen that shows it.
const SITE_LIST = 'assets/sitelist.js';
const SITE_LIST_BUDGET = 5 * 1024;
const SITE_PICK = ['assets/sitepick.js', 'assets/sitepick.css'];
const SITE_PICK_BUDGET = 4 * 1024;
const SITE_ICONS = files.filter((f) => f.startsWith('sites/'));
const SITE_ICONS_BUDGET = 200 * 1024;
const SITE_ICON_LIMIT = 4.5 * 1024;
// Folders (plan, Next features, steps 2 to 4): the card a folder opens into, and making one by dropping a tile on
// another. It loads on the first press of a folder or the first drop. The folder tile itself is in the main files.
const FOLDER = ['assets/folder.js', 'assets/folder.css'];
const FOLDER_BUDGET = 3 * 1024;
// 0.21.0 (plan, Next features, steps 7 to 9). The list under the bar with its tools (= sums, > commands) and the
// sum parser it shares with the Calculator widget load on the first key typed; the shortcut sheet and the right-click
// menu load on first use. Each has its own line.
const BAR = ['assets/suggest.js', 'assets/suggest.css', 'assets/calc.js'];
const BAR_BUDGET = 5 * 1024;
const KEYS = ['assets/keys.js'];
const KEYS_BUDGET = 1.5 * 1024;
const MENU = ['assets/menu.js'];
const MENU_BUDGET = 1.5 * 1024;
// Settings, Privacy loads only when that screen opens: what goes online, This computer only, and permissions (0.22.0).
const PRIVACY = ['assets/privacy.js'];
const PRIVACY_BUDGET = 2 * 1024;
// Ready-made looks: ten looks and their buttons, loaded when Background first opens (0.22.0).
const LOOKS = ['assets/looks-ui.js'];
const LOOKS_BUDGET = 1.5 * 1024;
// Import a bookmarks file, and a page's schedule: each loads only when first used.
const IMPORT = ['assets/import.js', 'assets/import.css'];
const IMPORT_BUDGET = 2.5 * 1024;
const SCHED = ['assets/sched.js'];
const SCHED_BUDGET = 1 * 1024;
const OWN = [SCENES, ...FOLDER, ...BAR, ...KEYS, ...MENU, ...PRIVACY, ...LOOKS, ...IMPORT, ...SCHED, ...THEME, ...WALLPAPER, NET_FILE, ...BROWSE, ...LISTS, ...DOCK, ...WIDGETS, ...LAYOUT, SITE_LIST, ...SITE_PICK];
const code = files.filter((f) => /\.(js|css|html)$/.test(f) && !OWN.includes(f));
const html = readFileSync(join(DIST, 'newtab.html'), 'utf8');
const linked = [...html.matchAll(/(?:src|href)="\.?\/?([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const firstPaint = ['newtab.html', ...new Set(linked)];

const problems = [];
const sum = (list) => list.reduce((n, f) => n + gz(f), 0);
const fp = sum(firstPaint), all = sum(code);

// Structure rows: no background worker, no content scripts, no host access.
const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'));
for (const key of ['background', 'content_scripts', 'host_permissions', 'optional_host_permissions', 'web_accessible_resources']) {
  if (manifest[key]) problems.push(`manifest has "${key}"`);
}
const allowed = new Set(['storage', 'search', 'favicon']);
// Asked for only when Recently closed tabs or Most visited is added, and given back when it is removed.
const allowedOptional = new Set(['sessions', 'tabs', 'topSites']);
for (const p of manifest.optional_permissions || []) if (!allowedOptional.has(p)) problems.push(`unexpected optional permission "${p}"`);
for (const p of manifest.permissions || []) if (!allowed.has(p)) problems.push(`unexpected permission "${p}"`);

// Network row: nothing in the shipped code may call out.
const NETWORK = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\s*\(|new\s+(XMLHttpRequest|WebSocket|EventSource)\b/;
for (const f of code.filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(join(DIST, f), 'utf8');
  if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
  if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
}

const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log('First paint (gzip):');
for (const f of firstPaint) console.log(`  ${f.padEnd(34)} ${kb(gz(f))}`);
console.log(`  ${'total'.padEnd(34)} ${kb(fp)} of ${kb(FIRST_PAINT_BUDGET)}`);
console.log('Loaded on demand (gzip):');
for (const f of code.filter((f) => !firstPaint.includes(f))) console.log(`  ${f.padEnd(34)} ${kb(gz(f))}`);
console.log(`All code: ${kb(all)} of ${kb(TOTAL_BUDGET)}`, process.env.BYTES ? all : "");
if (files.includes(SCENES)) {
  console.log(`Scene drawings, loaded only when a scene is used: ${kb(gz(SCENES))} of ${kb(SCENES_BUDGET)}`);
  if (gz(SCENES) > SCENES_BUDGET) problems.push(`${SCENES} is ${kb(gz(SCENES))}, over ${kb(SCENES_BUDGET)}`);
}
const wpFiles = WALLPAPER.filter((f) => files.includes(f));
if (wpFiles.length) {
  const t = wpFiles.reduce((n, f) => n + gz(f), 0);
  console.log(`Wallpaper, loaded only with Photo or the settings panel: ${kb(t)} of ${kb(WALLPAPER_BUDGET)}`);
  if (t > WALLPAPER_BUDGET) problems.push(`the wallpaper code is ${kb(t)}, over ${kb(WALLPAPER_BUDGET)}`);
  for (const f of wpFiles.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
    if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
  }
}
if (files.includes(NET_FILE)) {
  const f = NET_FILE, src = readFileSync(join(DIST, f), 'utf8');
  console.log(`Wikimedia Commons code, loaded only for a daily photo or the photo browser: ${kb(gz(f))} of ${kb(NET_BUDGET)}`);
  if (gz(f) > NET_BUDGET) problems.push(`${f} is ${kb(gz(f))}, over ${kb(NET_BUDGET)}`);
  if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
  if (/\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/.test(src)) problems.push(`${f} uses a network API other than fetch`);
  // Every address in it must be on one of the three Wikimedia hosts, and each of the three must be named.
  const named = new Set([...src.matchAll(/(?:https?:)?\/\/([a-z0-9.-]+\.[a-z]{2,})/gi)].map((m) => m[1]));
  for (const host of named) if (!NET_HOSTS.has(host) && !/^www\.w3\.org$/.test(host)) problems.push(`${f} names an unexpected host "${host}"`);
  for (const host of NET_HOSTS) if (!named.has(host)) problems.push(`${f} is missing the host "${host}"`);
}
for (const [label, list, budget] of [['Photo browser, loaded only when it opens', BROWSE, BROWSE_BUDGET], ['Picked photo lists, one loaded for each category opened', LISTS, LISTS_BUDGET]]) {
  const have = list.filter((f) => files.includes(f));
  if (!have.length) continue;
  const t = have.reduce((n, f) => n + gz(f), 0);
  console.log(`${label}: ${kb(t)} of ${kb(budget)}`);
  if (t > budget) problems.push(`${label.split(',')[0]} is ${kb(t)}, over ${kb(budget)}`);
  for (const f of have.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
    // A list holds file names only: no addresses, so a photo can only ever come from Commons.
    if (list === LISTS && (gz(f) > LIST_LIMIT || /https?:|\/\//.test(src))) problems.push(`${f} is over ${kb(LIST_LIMIT)} or names an address`);
  }
}
const themeFiles = THEME.filter((f) => files.includes(f));
if (themeFiles.length) {
  const t = themeFiles.reduce((n, f) => n + gz(f), 0);
  console.log(`Theme builder, loaded only when the Theme tab opens: ${kb(t)} of ${kb(THEME_BUDGET)}`);
  if (t > THEME_BUDGET) problems.push(`the theme builder is ${kb(t)}, over ${kb(THEME_BUDGET)}`);
  for (const f of themeFiles.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
  }
}
const wFiles = WIDGETS.filter((f) => files.includes(f));
if (wFiles.length) {
  const t = wFiles.reduce((n, f) => n + gz(f), 0);
  console.log(`Widgets, loaded only when one is on the page: ${kb(t)} of ${kb(WIDGETS_BUDGET)}`);
  if (t > WIDGETS_BUDGET) problems.push(`the widgets are ${kb(t)}, over ${kb(WIDGETS_BUDGET)}`);
  for (const f of wFiles) {
    const limit = widgetLimit(f);
    console.log(`  ${f.padEnd(34)} ${kb(gz(f))}${limit ? ` of ${kb(limit)}` : ''}`);
    if (limit && f.endsWith('.js') && gz(f) > limit) problems.push(`${f} is ${kb(gz(f))}, over ${kb(limit)}`);
  }
  for (const f of wFiles.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    // Weather and Exchange rate go online only through net.js, which refuses any host not on its list.
    if (f === W_NET_FILE) {
      if (/\b(XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/.test(src)) problems.push(`${f} uses a network API other than fetch`);
      for (const h of W_NET_HOSTS) if (![`"${h}"`, `'${h}'`, '`' + h + '`'].some((q) => src.includes(q))) problems.push(`${f} is missing the host "${h}" from its list`);
      for (const [, host] of src.matchAll(/["'`]([a-z0-9-]+(?:\.[a-z0-9-]+)+\.[a-z]{2,})["'`]/gi)) if (!W_NET_HOSTS.includes(host)) problems.push(`${f} names an unexpected host "${host}"`);
    } else if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
  }
}
for (const [label, list, budget] of [['Popular sites screen, loaded only when it opens', SITE_PICK, SITE_PICK_BUDGET], ['Arrange the page, loaded only when it opens', LAYOUT, LAYOUT_BUDGET], ['Page bar, loaded only with two or more pages (inside all code)', PAGES, PAGES_BUDGET], ['Page icons, loaded only with Icons on (inside all code)', PG_ICONS, PG_ICONS_BUDGET]]) {
  const have = list.filter((f) => files.includes(f));
  if (!have.length) continue;
  const t = have.reduce((n, f) => n + gz(f), 0);
  console.log(`${label}: ${kb(t)} of ${kb(budget)}`);
  if (t > budget) problems.push(`${label.split(',')[0]} is ${kb(t)}, over ${kb(budget)}`);
  for (const f of have.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
  }
}
for (const [label, list, budget] of [['Bar list and tools, loaded on the first key typed', BAR, BAR_BUDGET], ['Shortcut sheet, loaded on ?', KEYS, KEYS_BUDGET], ['Right-click menu, loaded on first use', MENU, MENU_BUDGET], ['Privacy screen, loaded when it opens', PRIVACY, PRIVACY_BUDGET], ['Ready-made looks, loaded when Background opens', LOOKS, LOOKS_BUDGET], ['Import a bookmarks file, loaded when a file is chosen', IMPORT, IMPORT_BUDGET], ['Page schedule, loaded when its clock is pressed', SCHED, SCHED_BUDGET]]) {
  const have = list.filter((f) => files.includes(f));
  if (!have.length) continue;
  const t = have.reduce((n, f) => n + gz(f), 0);
  console.log(`${label}: ${kb(t)} of ${kb(budget)}`);
  if (t > budget) problems.push(`${label.split(',')[0]} is ${kb(t)}, over ${kb(budget)}`);
  for (const f of have.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
  }
}
const folderFiles = FOLDER.filter((f) => files.includes(f));
if (folderFiles.length) {
  const t = folderFiles.reduce((n, f) => n + gz(f), 0);
  console.log(`Folders, loaded on the first press of a folder: ${kb(t)} of ${kb(FOLDER_BUDGET)}`);
  if (t > FOLDER_BUDGET) problems.push(`the folder card is ${kb(t)}, over ${kb(FOLDER_BUDGET)}`);
  for (const f of folderFiles.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
  }
}
const dockFiles = DOCK.filter((f) => files.includes(f));
if (dockFiles.length) {
  const t = dockFiles.reduce((n, f) => n + gz(f), 0);
  console.log(`Dock, loaded only when it is on: ${kb(t)} of ${kb(DOCK_BUDGET)}`);
  if (t > DOCK_BUDGET) problems.push(`the dock is ${kb(t)}, over ${kb(DOCK_BUDGET)}`);
  for (const f of dockFiles.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
  }
}
const size = (f) => statSync(join(DIST, f)).size;
if (files.includes(SITE_LIST)) {
  const src = readFileSync(join(DIST, SITE_LIST), 'utf8');
  console.log(`Popular sites list, loaded with the bookmark form or the popular sites screen: ${kb(gz(SITE_LIST))} of ${kb(SITE_LIST_BUDGET)}`);
  if (gz(SITE_LIST) > SITE_LIST_BUDGET) problems.push(`${SITE_LIST} is ${kb(gz(SITE_LIST))}, over ${kb(SITE_LIST_BUDGET)}`);
  if (NETWORK.test(src) || /https?:|\/\//.test(src)) problems.push(`${SITE_LIST} contains a network call or an address`);
  if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${SITE_LIST} evaluates code at runtime`);
}
if (SITE_ICONS.length) {
  const t = SITE_ICONS.reduce((n, f) => n + size(f), 0);
  console.log(`Ready-made site icons, one small file for each: ${SITE_ICONS.length} files, ${kb(t)} of ${kb(SITE_ICONS_BUDGET)} on disk`);
  if (t > SITE_ICONS_BUDGET) problems.push(`the site icons are ${kb(t)}, over ${kb(SITE_ICONS_BUDGET)}`);
  // Each drawing is one plain path and nothing else: no script, no style, no link out.
  const PLAIN = /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" viewBox="0 0 24 24"><path d="[-\d\sa-zA-Z.,]+"\/><\/svg>$/;
  // A site's own logo (Rahat, 9 December 2026) is a PNG or WebP picture under 16 KB, never an SVG.
  const isPicture = (b) => b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) || (b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP');
  for (const f of SITE_ICONS) {
    if (/^sites\/[a-z0-9_]+\.(png|webp)$/.test(f)) {
      if (size(f) > 16 * 1024 || !isPicture(readFileSync(join(DIST, f)))) problems.push(`${f} is not a PNG or WebP picture under 16 KB`);
    } else if (!/^sites\/[a-z0-9_]+\.svg$/.test(f) || size(f) > SITE_ICON_LIMIT || !PLAIN.test(readFileSync(join(DIST, f), 'utf8'))) problems.push(`${f} is not one plain drawing under ${kb(SITE_ICON_LIMIT)}`);
  }
}
const fonts = files.filter((f) => f.endsWith('.woff2'));
if (fonts.length) {
  const big = fonts.reduce((a, f) => (size(f) > size(a) ? f : a));
  console.log(`Fonts, loaded only when picked: ${fonts.length} files, largest ${big} at ${kb(size(big))} of ${kb(FONT_BUDGET)}`);
  for (const f of fonts) if (size(f) > FONT_BUDGET) problems.push(`${f} is ${kb(size(f))}, over ${kb(FONT_BUDGET)}`);
}

if (fp > FIRST_PAINT_BUDGET) problems.push(`first paint is ${kb(fp)}, over ${kb(FIRST_PAINT_BUDGET)}`);
if (all > TOTAL_BUDGET) problems.push(`all code is ${kb(all)}, over ${kb(TOTAL_BUDGET)}`);
if (problems.length) {
  console.error('\nWeight budget failed:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('\nWeight budget passed.');
