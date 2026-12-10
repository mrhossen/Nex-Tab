# Build decisions

Decisions made while building, on top of the plan. Each says what was chosen and why.

## Keyboard focus on a new tab (build step 2)

Chrome gives keyboard focus to its own address bar when a new tab opens, and an override page cannot take
it. Decision, as the plan proposed:

- **Default: accept it.** Our bar is the visual anchor and takes the cursor on click, `/` or Cmd/Ctrl+K.
- **Opt-in setting, "Focus the search bar on new tab" (experimental).** On load the page asks
  `chrome.tabs.update` to open `newtab.html?f=1` in the same tab. A navigation started by the browser hands
  focus to the page, and the page then focuses the bar. The cost: one extra page load (about 20 ms
  locally), and Chrome's address bar shows the extension's address instead of being empty.

The page tests check the reload and that the bar is focused afterwards. Headless Chrome has no address bar,
so whether the cursor truly leaves Chrome's own bar has to be confirmed by hand in desktop Chrome on macOS
and Windows (see `audit.md`). If it does not, the setting should be removed before submission.

## Glass blur budget

The plan caps blurred elements at about 10. The preview blurred every bookmark tile, which is up to 12 on
its own. Tiles are small and the built-in wallpapers are already soft, so in Glass they use a slightly
stronger fill with no blur of their own. Blur stays on the bar, the panel, the editor and widgets: 5
blurred elements with Glass and 3 widgets on the page.

## Readability on every Glass background

`scripts/contrast.py` measures text against all 7 backgrounds in 12 palettes, light and dark (168 looks), plus the 20 scenes, which always use light text.
Bookmark names sit straight on the wallpaper, so in Glass they use full ink with a soft halo. The lowest now is 5.2:1.

## Sync storage

Settings, each bookmark set and each widget are separate `chrome.storage.sync` items. Writes are batched
(250 ms, or 1.2 s while typing in a widget), so typing a note costs one write per pause and stays far inside
Chrome's 120 writes per minute. A page ignores the echo of its own writes, and a card someone is typing in
is not redrawn by a change from another tab.

## Site icons

Icons come from `chrome-extension://<id>/_favicon/?pageUrl=…`. Chrome returns a generic globe for sites it
has no icon for, so the page compares each icon with the one returned for an address that can't exist
(`nexchrome-no-such-site.invalid`) and shows the colored letter when they match. The letter is drawn
underneath, so nothing flashes.

## Bookmarks are links

Tiles are real `<a href>` links, so Cmd/Ctrl-click, middle-click and the context menu work as on any page.
"Open links in: New tab" adds `target="_blank"`.

## Zen mode

The page starts visible and fades after 3.5 idle seconds. The preview started hidden, which made a fresh
tab look empty.

## Project links

The card's own item holds its place, size, the project order and the project on screen. Each project is its
own sync item (`p_<id>`), kept under 7 KB, so 8 projects of 12 links never push one item past Chrome's 8 KB
limit. A backup carries the projects inside the card and splits them out again on import; the look code does
not include them. "Open all" uses `chrome.tabs.create`, which needs no permission, and asks first above 6
links. The all-code budget went from 40 to 45 KB for this widget (Rahat's call, 2 December 2026); first paint
is unchanged.

## Themes removed (0.5.0)

Versions 0.2 to 0.4 added the Nex-Theme features: built-in and saved themes, your own color, tone, a separate
dark look, the side panel Studio and window-color export. Rahat asked to remove them on 2 December 2026, so
0.5.0 is 0.1.2's code again. Settings saved by those versions still load: unknown keys are ignored, and the
old `themes` sync item is deleted on the next load. The `sidePanel` permission is gone, and the all-code
budget is back to 45 KB.

## Theme tab (0.6.0)

Rahat asked on 2 December 2026 to move Nex-Theme into Nex Tab as a settings tab called Theme. Chrome still has no
extension API to recolor its window, so the tab builds a static theme (manifest.json, an icon and, for the
gradient and texture frames, four frame images) and downloads it as a ZIP to load once with Load unpacked.
Everything is made in the page: an OKLCH palette fitted to contrast targets, a PNG writer on the browser's own
CompressionStream, and a stored ZIP writer. No network and no new permission.

- The New Tab background options of the standalone Nex-Theme are left out: with Nex Tab installed, Chrome's own
  New Tab page, where a theme's New Tab image would show, is never seen. The theme still sets the New Tab colors.
- The design is one `ctheme` sync item, read and checked by the tab itself, and it travels in the backup file.
- The builder (about 8 KB compressed) loads only when the Theme tab opens, so it has its own 10 KB row in
  `npm run size` instead of counting toward the 45 KB all-code budget, the way scene drawings and fonts do.
  First paint is unchanged.
- "No install" copies the frame color for Customize Chrome's custom color, which Chrome turns into its own
  theme. It matches less closely, but needs no file.

## Wallpaper (0.7.0)

Build steps 18 to 20. Up to 6 photos in IndexedDB (key per photo; the photo from before 0.7 keeps the key
`current` and becomes photo 1, then is measured again for the new fields). `localStorage` `nx-photo` now holds
the list of photo details: average color, hue, the brightness of the middle band (rows 6 to 13 of a 32 x 20
copy), whether a soft shade is needed (busy or within 0.12 of the 0.58 flip point), and a 16 px WebP copy for
the first frame (under 1 KB). Settings `wpFit`, `wpRotate`, `wpX`, `wpY`, `wpBlur`, `wpPick`, `wpDark`, `potd`
and `bgPrev` sync; photos do not. Every tab counts new tabs in `localStorage` (`nx-tabs`, bumped only by the
first-paint script). The dark mode photo shows with Appearance Dark, or Auto with Chrome in dark mode, and
sits out of the light rotation.

Photo of the day: Wikimedia Commons `Template:Potd/<UTC date>` through `action=expandtemplates`, then
`imageinfo` for a thumbnail of 1280, 1920 or 2560 px. Both use `origin=*` (anonymous CORS), no cookies and no
referrer, so no host permission is needed. At most one try an hour, the cached picture is used offline.
Could not be tried against the live API from the build machine (its network blocks Wikimedia); the page
tests use recorded reply shapes.

Weight: the wallpaper files (`photo.js`, `wallpaper.js`, `wallpaper.css`) have their own 8 KB budget,
loaded only with Glass on Photo or with the settings panel (Rahat's call, 2 December 2026). The 45 KB and
25 KB caps are unchanged. First paint grew from 17.8 to about 19.8 KB, for the photo list reader and the
Fit, focus, blur and shade styles.

## Ready-made photos (0.7.1)

Rahat asked for built-in photos, so Photo shows something without photos of your own. Six landscapes (Dusk,
Sunrise sea, Alpine, Dunes, Forest lake, Northern night) are drawn as SVG from a few numbers each in
`src/ui/ready.ts`; no image files ship. A synced `wpPre` holds the chosen one or ''. With none of your own
photos, Dusk shows, so a computer without your photos now shows Dusk instead of the style chosen before Photo.
Each is measured once per computer like your own photos (`nx-pre` in localStorage), so the text color and
first frame follow it. The wallpaper files are now 7.9 of their 8 KB budget.

## Dock (0.8.0)

Plan steps 21 and 22. A shelf at the bottom with its own list of up to 12 bookmarks, kept in the synced `dock`
item, apart from the three sets. Its icons are bookmark tiles built by the same function as the grid
(`app.tile`), so site icons, your own icons, colors and icon sizes all carry over. Shape and color can match the
bookmarks (a Pill grid gives round dock icons) or be set for the dock alone. Drag a bookmark between the grid
and the dock, or use Move to dock and Move to bookmarks in the editor. Alt with an arrow reorders either list.
Number keys open dock icons when bookmarks are off, and shortcuts work for dock bookmarks. Paste to add still
adds to the grid. The backup carries the dock; the look code does not.

Weight: `dock.js` and `dock.css` have their own 4 KB budget (2.6 KB now), loaded only when the dock is on or the
settings panel opens. First paint grew by about 0.7 KB for the shared drag code and the clearance styles that
keep the page clear of the dock from the first frame. The plan's widget budget (60 KB, Rahat's call) now has its
own row too, so `widgets.js` and `widgets.css` count there instead of in the 45 KB all-code cap: all code went
from 44.2 to 34.4 KB.

## Page layout (0.9.0)

Plan steps 23 and 24. The greeting, the search bar and the bookmarks are page parts (`#partGreet`, `#partSearch`,
`#partBm`). Centered is the old column and stores nothing. Top, Left and Low are constants in
`src/core/layout.ts`; Custom is the synced item `layout` (about 120 bytes), with a copy in localStorage
(`nx-layout`) for the first frame. Placing is CSS only: `paintStage` sets `--greet-x`, `--search-w` and so on,
and each part uses `left: calc(16px + x * (100% - 32px))` with `translate: calc(x * -100%)`, inside the zoomed
column, so Page size still scales the parts. A window narrower than 760 px keeps the column. The greeting and the
bookmarks can sit on a card. Arrange the page (Widgets tab) loads `arrange.js` and `arrange.css`: drag with a
center snap, resize from the right edge (the greeting's handle sets its text size), hide and bring back, cards,
arrow keys (Alt for small steps, Shift to resize, Delete to hide), and Esc or Done to leave. The backup carries
the custom layout.

Weight: the arrange files have their own 4 KB budget (3.3 KB). First paint grew from 21.2 to 22.7 KB, more than the
plan's 0.3 KB estimate: the placing code and ready-made layouts are in both the first-paint script and the page
script, plus the part styles. It is within the 25 KB cap.

## Widget frame and shapes (0.10.0)

Plan steps 25 to 27 and 37. Widgets no longer have a title bar or a free size. Each card has one of six shapes on
an 86 px grid (70 px cells, 16 px gaps): Circle, Pill, Small, Medium, Large and Extra large, and remembers the
corner it is nearest to and how many grid steps it sits from it (`a`, `gx`, `gy`), so a tidy column stays tidy on
any screen size. Drag a card anywhere that is not a control and it snaps to the nearest corner (Alt places it
freely); arrow keys move it a grid step, Shift with an arrow changes its shape, Enter opens its options, Delete
removes it. The round button opens the options: size, design, style (Card, Tinted, Solid, Clear, Photo, Pattern),
color (automatic or six), and Remove. The page holds 8 small squares of widgets (a Circle takes a quarter, a Pill
half, Medium 2, Large 4, Extra large 8) and at most 8 cards; a size that does not fit is refused. A new card takes
the first free spot from the top right. In a window under 760 px the cards sit in one row along the bottom, and
nothing is bigger than Medium.

Countdown, Your own lines, To-do, Habit dots, Today's focus and Project links have an edit page in the options,
because a small card has no room for a form. Project links edits its projects and links there.

Saved widgets from before 0.10 (free position and size) come over on first load: the nearest shape (Circle and
Pill are never picked), the nearest corner, then the first free spot; a sticky note keeps its text and gets the
nearest of the six colors in the Tinted style. If the old cards would take more than the room, the bigger ones
shrink. The type ids stay the same (`note` is the Sticky note), so nothing else in storage changes.

Each widget's face is its own file (`src/widgets/w/w-<type>.ts`), loaded only when that widget is on the page;
the frame and the shared pieces are `widgets.js` (7.9 KB) and `widgets.css` (4.6 KB). The six Photo-style
pictures are drawn SVGs in their own data file (`pics.js`, 2.6 KB), loaded only when a card uses Photo. Your own
photo for that style is shrunk to 720 px and kept in localStorage on this computer (`nx-wpic`), never synced. The
size check gives each widget file 3.5 KB (Project links 4.5 KB) and each data file 5 KB, inside the 60 KB
widget budget (about 26 KB used).

## Clocks, calendar, notes, events and the gallery (0.11.0)

Plan steps 28 and 29. Five new widgets, each its own file:

- **Clock** (`clock`): Digital, Analog and Flip, in Circle to Large. Large adds this week as a strip, with dots on
  days that have a birthday or an event. It follows the browser's 12 or 24 hour setting.
- **Multi-city clock** (`world`): Digital, Dials and Work hours (a bar from 9 to 5 for each city). Cities are
  picked by IANA time zone from the browser's own list (`Intl.supportedValuesOf`), so no data file is needed. It
  starts with London, New York and Tokyo, and can show your own time first. A slider on the larger shapes moves
  every city up to 12 hours either way to find a time that suits all of them; it is never saved.
- **Calendar** (`cal`): Date, Month and Week. Days with a birthday, an event or a countdown date get a dot.
- **Note** (`pad`): a plain note with Plain, Lined and Mono designs. It shares the Sticky note's text handling.
- **Birthdays and events** (`events`): Next up and List. Birthdays and anniversaries come round every year and
  can count the years (turns 32, 8 years); events are one date. The list is one shared sync item (`ev`, at most
  50) that the Calendar and Clock also read, rather than data inside one card, so it survives removing the card
  and the backup carries it on its own (`events`).

**Gallery.** The Widgets tab has an Open gallery button. The gallery lists every widget, shows the chosen one in
every shape it comes in, with its designs, styles and colors to try on example data, and each shape has its own
Add, turned off with the reason when that shape will not fit. It is its own file (`gallery.js` 3.0 KB and
`gallery.css` 1.2 KB), counted in the widget budget, and its example cards are dropped when it closes. The
quick list of widgets in the tab stays for a one-click add.

Faces that share data (Calendar and Birthdays and events) share one sync reader, so the frame runs each reader
once per change. Widget code is now about 40 KB of the 60 KB budget; the frame is 9.0 KB.

## More widgets, network widgets and optional permissions (0.12.0)

Plan step 30. Eleven new widgets, each its own file, all one per page:

- **Pomodoro timer** (`timer`, renamed from Focus timer): Digits, Ring and Rounds. 25 or 50 minutes of work,
  5 or 10 of break, a long break after four rounds. While it runs the tab title shows the time left. A soft chime
  plays only if the tab is open when a part ends; there is no background timer and no notification.
- **Calculator** (`calc`): Line and Keys. Its own small parser, never `eval`: + − × ÷ ^, brackets, percent
  ("18% of 240", and "200 + 10%" as on a pocket calculator), and length, weight, volume and temperature units
  ("5 kg in lb"). Enter keeps the sum; the last 6 are kept.
- **Water and breaks** (`water`): glasses toward a daily goal that starts again at midnight, or a countdown to the
  next break that glows when one is due. Page only, nothing reminds you when no tab is open.
- **Weather** (`weather`): Now, Hourly and Week, from Open-Meteo. The unit is chosen from the browser's locale
  (°F for the US and the few other places that use it), with no setting. The forecast is kept for 30 minutes.
- **Moon and sun** (`sky`): phase, sunrise and sunset worked out on the page from the place, with no request.
- **Prayer times** (`prayer`): worked out on the page. Karachi method and Hanafi Asr by default, with MWL, ISNA,
  Egypt, Makkah and Gulf, ±30 minutes per prayer, and the Hijri date from the browser (Umm al-Qura, ±1 day).
  Dhuhr is a minute after noon, as most published timetables print it.
- **Exchange rate** (`fx`): Rate, Convert, Chart and Compare (up to 4 pairs). Rates come from ExchangeRate-API by
  default, or the Currency API on jsDelivr, or the ECB through Frankfurter; every source is asked for USD rates
  and the pairs are worked out on the page, so the request never names your currencies. One rate a day for 14
  days is kept on this computer to draw the chart.
- **Recently closed** (`closed`) and **Most visited** (`top`): Chrome's own lists. Most visited lets you hide a
  site and show the hidden ones again.
- **Reading list** (`read`): paste or type links, tick them read; read ones clear after a week. At most 40.
- **Quote or word** (`quote`): one of 100 quotes or 100 words a day, with Show another.

**Places.** Moon and sun and Prayer times use the place set on the widget, else the Weather widget's city, else
the time zone's main city from a table built from the system's `zone.tab` (`wd-places.js`, 418 zones, 4.4 KB,
loaded only when needed). A place can be typed as a city or as "lat, lon".

**Network.** All widget requests go through one file, `net.js`, which keeps each answer in `storage.local` with
its time, asks again only when it is older than the widget's limit, shows the last copy offline, and sends no
cookies or referrer. `npm run size` allows `fetch` in no other widget file and fails if `net.js` names a host
outside its list of five. Nothing is asked until the widget is on the page and has a place or pairs; the
gallery's examples never go online.

**Optional permissions.** `sessions` and `tabs` (Recently closed) and `topSites` (Most visited) are optional.
They are asked when the widget is added, from the click itself so Chrome shows its prompt, and given back when
the widget is removed (asked again on Undo). Without them the card shows an Allow button. The size check fails
on any other optional permission.

**Weight.** The widget code is now about 76 KB, so the widget budget went from 60 to 78 KB (Rahat, 3 December 2026): the three data files (places, quotes,
words) are about 10 KB of it, and the rest is the eleven faces and their shared CSS. Each face still loads only
when its widget is on the page, so a page with one widget loads the frame (about 15 KB) plus that face.

## Dock on top (0.13.0)

Rahat asked for a way to put the dock at the top of the page. Bookmarks, Dock now has **Position**: Bottom (the
default, as before) or Top. It is one setting, `dockPos`, saved with the others; the stage gets
`data-dock-pos="top"` before the first frame, so the page never jumps.

On top the shelf mirrors itself: icons sit at the top edge and magnify downward, the name bubble shows below the
icon, the open-site hop bounces down, the edit button moves to the lower corner, Hide waits above the edge and
comes back when the pointer reaches the top, and the Bar shelf hangs from the top edge with rounded lower corners.
The page keeps clear of it the same way it does at the bottom: the centered column gets top padding, and placed
layouts (Top, Left, Low, Custom) get a larger `--top`, so the Top layout's search bar sits under the dock. Narrow
windows keep the widget row at the bottom without the dock's gap.

**Weight.** About 0.2 KB of CSS in the dock's own file (2.9 of 4 KB) and 0.1 KB on the first paint (22.8 of 25 KB).

## Pages (0.14.0)

Rahat asked for a tiny bar on the left that shows several pages, switched by keyboard or mouse. A page is a whole new
tab screen with its own bookmarks, widgets and layout, over the shared background and dock. The three bookmark
sets became pages, so nothing moves in storage: a page is one of six bookmark lists (`set0` to `set5`), and the
synced item `pages` lists them in order with each page's icon and, once arranged, its own layout (`lay`: layout,
greeting, search bar, bookmarks and their cards) and Custom layout (`free`). With no `pages` item, the old Bookmark
sets setting says how many pages there are, and a list nobody has changed still follows it.

**Switching.** Click a mark; scroll over the page (one page per gesture, after about 60 px, then a 0.4 s wait;
Settings can turn it off); PageUp, PageDown and the arrow keys (wrapping), Home and End; Alt+1 to 6. Keys are
ignored while typing, with settings or a dialog open, in Arrange the page, and on widget cards and bookmark tiles,
which use the arrows themselves. Switching writes only `localStorage`, so other tabs stay on their own page. A new
tab opens on the page last shown, or on the first page with Open on, First page.

**The bar.** Marks are Dots (default, the page on screen is a taller pill), Icons (16 line drawings, chosen per page
from the right-click menu, loaded as their own 0.9 KB file only with Icons on), Numbers or Letters. Backing Clear or
Card, Side Left or Right, Hide until the pointer is near, and zen mode hides it too. Narrow windows always use dots.
The + appears on hover. Hovering a mark shows the page name. Right-click a mark to rename, change its icon, move it or
delete it (with a confirm and an Undo toast). Alt with Up or Down on a focused mark moves that page. Drop a bookmark
tile on a mark to move it there; the bookmark editor also has Move to page.

**Widgets.** Each widget card names its page (`pg`), or has none and shows on every page. Its options have a Page
choice. Room is per page (8 squares, 8 cards), with 24 cards in total; Project links and Reading list stay one in all.
Adding the second page gives the cards so far to the first page, so the new page starts empty. Deleting a page
deletes its bookmarks and cards; the last page left takes its layout into the shared settings, so it looks the same.

**First paint.** `nx-settings` now holds the effective settings of the page a new tab opens on, and `nx-layout` its
Custom layout, so the first frame is the right page with no new work in `boot.js`. The bar itself loads after.

**Weight.** First paint 23.5 of 25 KB (+0.7 KB, mostly settings and page data in the main file). The bar is 5.3 KB
(3.7 KB code, 1.6 KB CSS), over the 4 KB line in the plan, so Rahat raised its line to 5.5 KB (3 December 2026). All code is 44.4 of 45 KB.
Widgets 76.8 of 78 KB.

## Online photos (0.15.0)

Rahat asked for free photos from online, in categories (4 December 2026), then for short category names. Build
steps 41 to 45.

**Source.** Wikimedia Commons only. It needs no key and no host permission (`origin=*`, no cookies, no referrer),
and every photo has a licence and an author. Unsplash and Pexels forbid wallpaper apps and need a secret key,
Pixabay needs a key, Picsum has no categories and Openverse loads from many hosts.

**Photo of the day fix.** Since 0.7.0 the code accepted pictures only from `upload.wikimedia.org` and asked for
2560 px. Commons now serves thumbnails from `thumb.wikimedia.org`, at fixed widths only (330, 500, 960, 1280,
1920, 3840), so the photo no longer loaded. Both hosts are accepted now and the width is 1920 or 3840.

**Categories.** Twelve: Nature, City, Animals, Travel, Food, Sports, Technology, Space (Rahat's eight), and
Flowers, Architecture, Art, Night. Each has 24 photos picked by hand from Commons featured pictures, stored as
file names only (`src/photos/pl-<key>.ts`, about 0.7 KB each, loaded one at a time). Picks avoid recognisable
faces, military subjects, nudity, pork and alcohol. Every pick is at least 2560 x 1440 and public domain, CC0,
CC BY or CC BY-SA; the licence is checked again from the live reply before a photo is shown or used.

**The browser** (`src/photos/browse.ts`, loaded when it opens, from Look, Background or the Minimal note). A
notice comes before the first request. Categories on the left, a grid of 330 px thumbnails, a search box, and a
bar for the chosen photo with its title, author, licence, a link to its Commons page and Use this photo. Using a
photo downloads it once at 1920 or 3840 px, shrinks it like an uploaded photo and saves it in Your photos with
its credit, which shows in the corner (a pill until 0.16.1, a camera icon since) and in the Look tab. Your photos holds 12 now, up from 6.

**More from Wikimedia and search.** More asks for featured pictures in the category in a random order, 24 at a
time, wallpaper size and shape only (at least 2560 x 1440, 1.3 to 2.2 wide for 1 high), free licences only, no
restriction notes. Search sends the typed words with the same filters. The extra photos of a category are kept
for a week (48 at most) so a reopened category makes one request. These live results are not reviewed by hand.

**Daily photo.** The switch became a choice: Off, Picture of the day, or a category. A category shows one of
its 24 picks a day, by day number. The synced switch `potd` stays, so an old setting carries over, with a new
`daily` setting for the category. One try an hour at most; offline, the last photo stays.

**Code layout.** `commons.js` is the only wallpaper file that goes online and has its own check: its addresses
must be the three Wikimedia hosts and nothing else. `photo.js` no longer has any network code; it loads
`commons.js` only when a daily photo is due.

**Weight.** First paint 23.9 of 25 KB (+0.4 KB: the new setting and the browse buttons). All code reached 45.0 of
45 KB, so its cap is 46 KB now (Rahat allowed raising caps, 4 December 2026). New lines outside all code:
Wikimedia code 1.8 of 2 KB, photo browser 5.0 of 6 KB, picked lists 8.9 of 10 KB (one file of about 0.7 KB loads
per category opened). Wallpaper 7.7 of 8 KB. Opening the browser on one category costs about 7.5 KB of code plus
the thumbnails.

**Not tried live from the build machine.** Its network blocks Wikimedia. The request shapes were checked by hand
against the live API in a browser, and the page tests use recorded replies.

## Review fixes, link suggestions and first run (0.16.0)

From the review of 0.15.0 (5 December 2026). Rahat said build to the suggested set.

- **Sync storage full.** Chrome gives an extension 100 KB of sync storage in all. Saves that fail for space now
  show a notice once per tab ("Sync storage is full"), with a link to a storage meter in More. Saves refused for
  writing too often are tried again after a minute instead of being dropped.
- **Country domains.** The bar knows every two-letter country ending (grouped by first letter in one pattern),
  so `publico.pt` and `goo.gl/x` open. `.py` and `.md` stay searches, because typed alone they are files.
- **Good night** from midnight to 5 AM.
- **Focus setting.** Coming Back to the page no longer reloads it forward again, so Back can leave. It still
  needs the hand check in real Chrome (audit, check 1).
- **Backups** always carry uploaded icons (128 x 128, a few KB each).
- **Settings.** Page layout and the On the page switches moved from Widgets to Page. The Chrome theme builder
  opens from More (Chrome window, Theme builder), so the panel has five tabs. Find a setting, above the tabs,
  shows matching rows from every tab at once; Esc clears it.
- **Link suggestions** (`src/core/suggest.ts`, loads on the first key). Matches names and sites of bookmarks on
  every page, the dock, Project links and unread Reading list links; best first, up to six. Arrow keys pick,
  Enter opens, Esc closes. Enter with nothing picked still searches. A switch in Page, Search turns it off.
- **First run** (`src/ui/start.ts`, loads only when needed). Shows when sync storage holds no settings, no widgets
  and no bookmarks, and this computer has not finished it (`nx-start` in localStorage). Look, 12 popular sites
  (tap again to remove), "Add your most visited" (asks for topSites, gives it back after unless a Most visited
  widget needs it), and a name. Page tests start past it; the first-run tests clear the flag.
- **Weight.** All code 46 to 51 KB (50.7 used); first paint 24.5 of 25 KB.

## Photo credit icon (0.16.1)

Rahat asked to remove the credit line and show the credit from an icon on hover (9 December 2026). The pill of
text in the corner is gone. A photo from Wikimedia Commons now shows a small camera beside the gear, at the same
faded strength as the gear. Pointing at it, or reaching it with Tab, shows a card with the title in bold and the
author, licence and "Wikimedia Commons" under it, wrapped so nothing is cut off. A click still opens the photo's
page on Commons, and settings still show the credit under Your photos.

**Licence.** CC BY and CC BY-SA ask for a credit that is reasonable for the medium. The credit stays one hover or
one click away on the page, is always in the page text for screen readers (`aria-label`), and links to the source,
which is how many wallpaper and new tab pages credit photos.

**Dock.** With a dock at the bottom, the dock keeps 108 px clear at each side while a credit shows, so it never
runs under the camera.

**Weight.** First paint 24.6 of 25 KB (+0.1 KB), all code 50.8 of 51 KB, wallpaper 7.9 of 8 KB.

## Settings as a home list (0.17.0)

Rahat asked for settings that are friendlier and easier (9 December 2026), then for an icon choice per page in
settings, a smooth move between pages, and for the dock's + button to go.

**Home and screens.** The five tabs are gone. Settings open on a home list of nine rows (Background, Greeting,
Search bar, Bookmarks, Dock, Widgets, Pages, Layout, More), each with an icon and a line that says what is set
now. Greeting, Search bar, Bookmarks and Dock carry their on/off switch on the row and again in the header of
their screen; a screen that is off greys out. A row opens its screen with a short slide, Back or Escape returns,
and the panel reopens where you left it within the tab. Theme and Light or dark stay at the top of the
home list. Find a setting shows every match under its screen's name.

**Choices as pictures.** Theme, layout, bookmark shape and tile color, and the dock's background are drawn
choices (`.picks`, glyphs in CSS). Background splits into Colors, Scenes and Photos. The Photo tile is gone: a
photo is picked from the Photos list.

**Reset.** Every screen ends with "Reset this page" and More holds "Reset all settings". Both show an Undo strip
for 9 seconds.

**Page icons.** With Show pages as Icons, each row of the pages list has an icon button that opens the same 16
icons as the rail's menu.

**Page slide.** Switching pages moves the old page out (0.14 s) and the new one in (0.28 s), up or down by
direction. It is two steps, not one overlapping slide: keeping a copy of the old page on screen needs
`view-transition-name` or an opacity layer, and both drop the glass blur of everything inside. Only `transform`
moves. A second press during a move counts from the page being moved to. None with reduced motion.

**Dock.** The + at the end of the dock is gone; bookmarks are dragged in or sent with Move to dock. The dock's
screen says "Same look as my bookmarks" in place of two Match choices.

**Tests.** `go(page, pane)` in `tests/e2e/fixtures.ts` opens a settings screen.

**Weight.** All code 51 to 53 KB (52.9 used, 63 bytes spare), page bar 5.5 to 6 KB (5.6 used), first paint
unchanged at 24.6 of 25 KB.

**Editor's bottom bar (0.17.1).** Rahat's screenshot showed the bar of the Edit bookmark dialog overflowing with the
dock on and two pages: Remove, Move to bookmarks, Move to page, Cancel and Save do not fit in 340 px. Remove is now
a trash icon, and the two move controls are one "Move to" menu (`#bmPage`) that lists Dock, or Bookmarks from the
dock, and the other pages. All code 53.0 of 53 KB (7 bytes spare).

## Ready-made site icons (0.18.0)

Rahat asked for the bookmark form to offer an icon from our list of popular sites when the site is in it (9 December
2026). This builds the icon half of the Popular sites plan (the way Rahat chose on 5 December: one-color icons that
ship with the extension). The sites browser, the bulk "use library icons" button and the welcome card are not built.

- **Files.** `npm run sites` (`scripts/sites.mjs`) reads `scripts/sites/site-list.txt` and copies each site's drawing
  from Simple Icons 16.39.0 (CC0, pinned as a dev dependency) to `public/sites/<name>.svg`, 185 files, 170 KB on
  disk. Each is one plain path; the size check and a unit test refuse anything else. It also writes
  `src/sites/data.ts`: host, icon name and color for each site. Jira waits (its address has a path), and sites
  with no drawing in Simple Icons have none here: no logo is drawn by hand. Both outputs are committed, so a build
  does not need the script.
- **Bookmark.** A new field `si` holds the icon's name, and the site's color goes in the existing `bg`. Order on a
  tile: uploaded icon, ready-made icon, Chrome's site icon, letter. The tile shows the drawing as a CSS mask filled
  with the tile's text color, so it is white or dark to suit the color under it, and follows the theme when the
  bookmark has no color. If the file is gone (a brand removed in a later version) the letter shows.
- **Form.** `src/sites/sitelist.ts` (2.2 KB, its own 3 KB line) loads with the form. When the address is a site in
  the list, also with another first word such as m.youtube.com, the Icon row shows "Ready-made icon". Picking it
  sets the site's color; "Use site icon" goes back and restores the color the bookmark had. It is a choice, never
  applied on its own.
- **Trademarks.** Shape unchanged, shortcut use only, one file per brand so one can be removed the same day, and a
  "not affiliated" line in the README and the store listing.
- **Weight.** First paint 24.6 to 24.7 of 25 KB. All code 53 to 54 KB (53.4 used). The zip grows by about 100 KB.

## Popular sites screen (0.19.0)

Rahat asked for a way to search the popular sites, and for ready icons for verpex.com, pagespeed.web.dev,
tinypng.com and torrentbd.net (9 December 2026).

- **Screen** (`src/sites/sitepick.ts`, loads when it opens, 2.2 KB of its own 4 KB line). A list of 14 groups at
  the side, a search box that looks through every group by name or address, and a grid of sites. One press adds a
  site to the page, with its ready-made icon and color when it has them. A site added here can be taken back
  here; one that was on the page before is ticked and cannot be pressed. It stops at 12. Bangladesh comes first
  when the computer's time zone is Asia/Dhaka. It opens from "Popular sites" in the Add bookmark form and in
  Bookmarks in settings. Escape clears the search, then closes.
- **Frame.** The full-page frame (side list, bar, grid) is the photo browser's. Its rules moved to
  `src/photos/frame.css`, which both screens load, so the photo browser's own file names stay as they were.
- **List.** `src/sites/data.ts` now holds every site with its group and name: 239 sites, 187 with a drawing, 3.4 KB
  of a 5 KB line. A site with no drawing ships no color either (the earlier guessed colors are dropped): in the
  screen it shows the site's own icon from Chrome if Chrome has it, or a letter, and its bookmark is a plain one.
- **The four sites.** PageSpeed Insights has a drawing in Simple Icons and got it. Verpex, TinyPNG and TorrentBD
  have none there, and no logo is drawn by hand or copied from a site, so they are in the list without one. On a
  computer that has opened them, Chrome's own icon for the site shows. Jira is in now too (its address has a path,
  so it is added from the screen but not matched in the form).
- **Weight.** First paint 24.8 of 25 KB (one more line in the lazy loader). All code 53.5 of 54 KB.

**More sites, and a site's own logo (0.19.1).** Rahat added Google Tag Manager, Toggl and Hostinger, which have a
drawing in Simple Icons, and SiteGround, which has none (9 December 2026): 243 sites, 190 drawings. The same day he
chose, on a decision card, to ship TinyPNG's own logo for a sharp icon, knowing no licensed collection has one. The
code for that is in: an icon name with an extension (`tinypng.png`) is a picture kept in `scripts/sites/own/`,
copied to `public/sites/` by `npm run sites`, PNG or WebP under 16 KB, never SVG, shown whole like an uploaded
icon and with no color under it. The picture itself is added when Rahat sends it.

**TorrentBD removed (0.19.2).** It was added on 9 December 2026 at Rahat's request and taken out the same day at
his word, after the note that a torrent site in the list could cause trouble in the Chrome Web Store review.
Download sites stay out of the list. 242 sites.


## Folders, Cover and Undo (0.20.0)

From the next-features plan of 10 December 2026 (steps 1 to 6), built the same day at Rahat's "build that". His
open choices were left to the plan's defaults, listed here so they can be changed.

- **Folders.** Drop a bookmark on the middle of another (the inner part of its icon) and the two become a folder
  named Folder, in the other one's place. Dropped near the edge, a tile still goes before the other, as before.
  A tile dropped on a folder goes in. A folder holds up to 12, counts as one of the 12 places in its list, works in
  the dock too, and never holds another folder. A press (or its number key) opens a card: rename at the top, the
  bookmarks in the grid's own look, Add, Open all (each in a new background tab), Ungroup (back in the folder's
  place, if the list has room), and Done. A bookmark dragged out of the card goes to the end of the folder's list;
  the form's Move to has "Out of the folder" too. The last bookmark out takes the folder away.
- **Saved data.** The folder in its list is `{ name, url: '', fd: '<8 letters>' }`; what it holds is its own sync
  item `f_<id>` = `{ items }`, because Chrome allows 8 KB per item and a page's list must stay small. Both are
  written in the same batch. A local copy, `nx-folders`, draws the folder's small icons in the first frame. When
  the page reads sync storage it drops any `f_` item no list points to (left by a change cut short). Shortcuts,
  suggestions, uploaded icons and the backup file all reach inside folders. A folder whose item has not arrived
  yet shows empty rather than being removed, since sync can deliver the two at different moments.
- **Cover.** An eye button beside the gear. Bookmark icons and names and widget contents become plain shapes;
  the greeting, the bar and the background stay. It is kept in local storage on that computer only (`nx-cover`),
  never synced, and `boot.js` sets it before the first frame, so a reload while sharing shows nothing. No key
  for it yet; the shortcut sheet in 0.21.0 is the place to decide one.
- **Undo.** Removing a bookmark shows "Removed X. Undo" for 8 seconds. Undo puts back only the lists the removal
  changed (a folder emptied by it comes back too). An uploaded icon is deleted only when the 8 seconds pass.
- **First paint trim.** Reading sync storage and following other tabs, paste to add, the "storage is full" note,
  uploaded icons and the bar's address check (`classify.ts`) now load just after the first frame, all in one file,
  `later.js` (2.5 KB). The form, settings and two widgets take the address check and icon code from it, so they
  stay in that one file rather than two more small ones. The first frame is drawn from local copies as before; Enter waits for the address
  check if it has not arrived. First paint went from 24.8 to 24.7 of 25 KB with folders and Cover in.
- **Weight.** Folder card 2.2 KB of its own 3 KB line. All code 53.6 to 56.7 KB, so its cap goes from 54 to 57 KB:
  about 1.4 KB of folder hooks in the main files, 0.5 KB for Cover, 0.4 KB for Undo, and the rest is the cost of
  `later.js` being compressed on its own.

## Bar tools, shortcut sheet and right-click menu (0.21.0)

Plan steps 7 to 10, built on 10 December 2026 after 0.20.0.

- **Answers.** The list under the bar now starts with the bar's own tools. A sum or a unit change shows its answer
  as you type, using the Calculator widget's own parser (`calc.ts`, never eval): `18% of 240`, `200 + 10%`,
  `5 kg in lb`, `30 c in f`. Only text that starts like a sum is tried, so a year such as `2026` is left alone.
  With `=` in front the answer is picked, and Enter copies it and leaves it in the bar for the next sum; without
  `=`, Enter still searches. If Chrome refuses the copy, the answer still goes in the bar.
- **Commands.** `>` and a word lists matching commands, the best first and already picked, so Enter runs it:
  dark, light, auto, glass, minimal, cover, add, sites, dock, zen, bookmarks, greeting, settings, background,
  widgets, pages, backup, shortcuts, and `page <name>` for each other page. A `>` or `=` with nothing to run does
  nothing on Enter, rather than search for it. Commands work with link suggestions turned off.
- **Own shortcut words** for commands were in the plan's step 8; they are left for later, since the commands
  already match the first letters typed.
- **Shortcut sheet.** `?` outside a field, or `> shortcuts`, opens a card listing every key.
- **Right-click menu.** On a bookmark: Open in a new tab, Edit, Copy address, Remove (with Undo). On a folder:
  Open, Open all in new tabs, Ungroup. It works in the grid, the dock and inside a folder's card, opens with the
  keyboard's menu key too, and moves with the arrow keys. It is a popover, so a press outside or Esc closes it.
- **Weight.** The suggestions list, its tools and the shared sum parser now have their own line (4.1 of 5 KB)
  instead of counting in all code, like the dock and the popular sites screen. The sheet and the menu have a
  1.5 KB line each (1.2 used). All code 55.1 of 57 KB; first paint 24.8 of 25 KB.

## Ready-made looks and privacy (0.22.0)

Plan steps 11 to 15, built on 10 December 2026 after 0.21.0.

- **Ready-made looks.** Ten looks at the top of Background, each a set of choices that already exist (theme, light or
  dark, background, palette, glass strength and dim, bookmark shape, fill, size, icon and labels), so every one is a
  combination the readability audit already measures. One press applies it, the button shows as pressed while the
  page matches it, and the note offers Undo, which puts back the same choices as they were. Bookmarks, widgets and
  photos are not touched. `> looks` opens them. Looks are written as data (`core/looks.ts`) rather than look codes,
  so they stay readable and need no decoding.
- **Match colors to photo** (plan step 12) already exists as the photo setting of that name, so nothing was built.
- **Privacy screen.** A new home list row, between Layout and More. It lists what can go online and whether it does
  now, where your things are kept, the permissions Chrome has given Nex Tab from `chrome.permissions.getAll()` with a
  Remove button on each optional one, and what Nex Tab never does. Its code loads when the screen first opens
  (`ui/privacy.ts`, its own 2 KB line).
- **Offline** is a flag on this computer (`nx-offline` in localStorage). `commons.ts` throws before any request and
  `net.ts` returns the kept copy, so Daily photo, the photo browser, Weather and Exchange rate stop at the two places
  allowed to go online. The browser and the two widgets say that Offline is on rather than that the network failed.
- **This computer only** is a flag too (`nx-local`). `store.ts` writes to `chrome.storage[where()]`, and reading and
  following changes (now `core/remote.ts`, passed on by `later.ts` so it waits until after the first frame) use the
  same area and only Nex Tab's own keys, since `storage.local` also holds uploaded icons and widgets' copies. Moving
  copies every item first and flips the flag only once the copy saved, so a sync area too small for it leaves
  everything as it was. Moving here leaves the synced copy until "Remove it" (two presses); moving back replaces
  what sync holds and clears the local copy. Remote changes from other computers are ignored while it is on.
- **Weight.** Reading storage moved out of the first paint into `later.js` to make room: first paint 24.8 of 25 KB.
  All code 57.0 of 57 KB, with the Privacy screen on its own line (1.4 of 2 KB).

## Widgets: Timetable, Colors and upgrades (0.23.0)

Plan steps 16 to 21, built on 10 December 2026 after 0.22.0.

- **Save open tabs** (Project links). A button on the card and on its edit page turns this window's web pages
  (http and https only, up to 12) into a new project named "Tabs, <date>", then opens the edit page on its name.
  Chrome asks for the optional `tabs` permission the first time; nothing is read before the press. The edit page
  says why it could not (no permission, no web pages, 8 projects).
- **Timetable.** Rows of day, start, end, title, place and join link (https only; anything else is dropped when
  read). Up to 40 rows; "Every weekday" and "Every day" add five or seven at once. Designs: Now and next, Today and
  Week, in Pill to Extra large. It redraws once a minute, and the week starts on the browser language's first day.
- **Colors.** Up to 12 colors, newest first. Press one to copy it as HEX, RGB or HSL (picked on the edit page). Pick
  from screen uses the EyeDropper API, so it appears only where Chrome has it. Colors can also be typed as #rgb,
  #rrggbb or rgb().
- **To-do lists and due dates.** Up to 4 lists of 10. Each task keeps its list number, so older cards read as one
  list named To-do. With more than one list, the card's title moves to the next list. A due date shows as Today,
  Tomorrow, a weekday, a date or "n days late".
- **Focus time and Focus screen** (Pomodoro). A finished work round adds its minutes to the day it ended (kept 14
  days); Large shows today's total and the edit page draws the last 7 days. Focus screen puts the timer alone over
  the page (full screen where Chrome allows), with Pause, Skip and Exit; Esc closes it.
- **Holidays in Calendar** stay for later, as the plan said.
- **Weight.** The widgets line goes from 78 to 84 KB, as planned (83.5 used; the small Delete cross is now shared from kit.ts). Ready-made looks moved out of the
  settings panel into their own file, loaded when Background opens (0.9 of 1.5 KB), which brings all code to
  56.4 of 57 KB. First paint 24.8 of 25 KB.

## Import, drop a link, page schedule, background per page (0.24.0)

Plan steps 22 to 24, built on 10 December 2026 after 0.23.0. The last release of the plan.

- **Import file.** Settings, Bookmarks reads the Netscape bookmark file every browser exports. Strict: the file must
  start with its `<!DOCTYPE NETSCAPE-Bookmark-file-1>` line and be under 5 MB; `DOMParser` builds a document that
  runs nothing and loads nothing (not even the icons in the file); only `http` and `https` addresses up to 2048
  characters are kept; at most 40 folders, 8 deep. Each folder in the file is listed with Add here (to the page on
  screen, leaving out links already there, as many as fit) and As a folder (up to 12, as one Nex Tab folder), each
  with Undo. Addresses are saved the way the bookmark form saves them. The reading is `core/bmfile.ts`, the screen
  `ui/import.ts`, loaded when a file is chosen (its own 2.5 KB line).
- **Drop a link.** A link dragged from another tab or app onto the page opens the add form with it, like paste to
  add, when the page has room. Drags of the page's own tiles are left alone. Dropping a link no longer opens it in
  the tab, which is Chrome's default.
- **Background per page.** A page can keep `look` (background, the style before Photo, palette, time of day colors,
  photo number, ready-made photo and dim). The page's settings are the shared ones, then its layout, then its look.
  While a page has one, changes in Background go to it. The switch "Only on this page" shows with two or more pages.
  The cached first-frame settings already hold the page's look, so there is no flash.
- **Page schedule.** A page can keep `at` = days (a 7-bit mask, Sunday first), start and end minute; an end before
  the start runs past midnight, and today's day counts after midnight. `cacheOpen` keeps `nx-sched` on this computer:
  each schedule with the settings that page paints. The first-paint script picks the first one that covers the
  moment, paints it, and marks the stage, and the page code opens on it. That page is not saved as the last page,
  so after its hours a new tab opens as set under Switching. The first page in the list wins when two overlap.
- **Weight.** The saving code (`saveSettings`, `setSettings`, photos) moved from `app.ts` to `save.ts`, used only by
  parts that load on demand, which keeps first paint at 24.9 of 25 KB with the schedule check in it. All code goes
  from 57 to 58 KB (57.6 used). The schedule editor has its own 1 KB line (0.8 used).

