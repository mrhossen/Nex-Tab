# Nex Tab

A calm new tab page for Chrome: one search bar, the bookmarks you add yourself, and an optional frosted
glass look. It is built to weigh almost nothing.

- **Minimal** theme by default, in light and dark. **Glass** is opt-in, with 7 CSS backgrounds in 12 color
  palettes, 20 dark scenes (stars, galaxies, planets, code, lights), or up to 12 photos: your own, or free ones from Wikimedia Commons in 12 categories (Nature, City, Animals, Travel, Food, Sports, Technology, Space, Flowers, Architecture, Art, Night), with search and an optional daily photo. Each free photo keeps its credit.
- **Search** goes to your default search engine through Chrome's search API. Addresses open directly, including every country domain. As you type, the bar lists your own links that match (bookmarks on every page, the dock, project links, reading list); arrow keys pick one. Nothing leaves your computer.
- **First run**: a card with three quick choices (Minimal or Glass, popular sites or your most visited, your name). It shows once.
- **Bookmarks** you add by hand, with the site's own icon or a colored letter, in four sizes and 4 to 6 columns, or an icon you upload (kept on that computer). Up to 3 sets of 12.
- **Welcome message**: good morning, afternoon, evening or night above the bar, with your name if you add one. A slider sets its size from 60% to 200%, 14 fonts change its look (11 ship with Nex Tab and load only when picked), and it can be turned off.
- **Folders**: drop one bookmark on the middle of another and the two make a folder, in the grid or the dock. A folder holds up to 12 and opens into a card where you rename it, add to it, open all of it, drag a bookmark out, or ungroup it. Number keys, site shortcuts and the bar's suggestions reach the bookmarks inside.
- **Cover**: the eye button beside the gear turns bookmarks and widgets into plain shapes, for sharing your screen. Press it again to show them. Only that computer remembers it.
- **Undo**: removing a bookmark shows Undo for 8 seconds.
- **Import file** (Settings, Bookmarks): bring in the bookmarks file Chrome or another browser exports (an .html file). Nex Tab lists the folders in it; add one to the page on screen, or add it as one folder, with Undo. Only web links are read, and only as many as fit.
- **Drop a link** from another tab or app onto the page, and the Add bookmark form opens with it filled in, like paste to add.
- **A background for one page**: with two or more pages, Background has an "Only on this page" switch, so a page keeps its own background, colors and dim while the others share theirs. It shows from the first frame.
- **Page schedule**: in Settings, Pages, the clock beside a page opens it by itself on the days and between the times you pick, such as Work on weekdays from 9 to 5. You can still change page; after those hours, a new tab opens as before.
- **Bar tools**: type `=` and a sum or a unit change (`= 18% of 240`, `5 kg in lb`) to see the answer; Enter copies it. Type `>` and a word to run a command: `> dark`, `> glass`, `> cover`, `> add`, `> dock`, `> page work`, `> settings` and more.
- **Shortcut sheet**: press `?` to see every key.
- **Ready-made looks**: ten whole looks (Paper, Ink, Aurora, Lagoon, Peach, Sage, Rose, Graphite, Night sky, Nebula) at the top of Background. One press sets the theme, background and bookmark style, with Undo. Also `> looks`.
- **Privacy screen** in settings: what goes online and when, which permissions Chrome gave Nex Tab (optional ones can be given back), an **Offline** switch that stops every request on that computer, and **This computer only**, which keeps settings, bookmarks and widgets out of Chrome sync.
- **Right-click** a bookmark to open it in a new tab, edit, copy its address or remove it; a folder to open, open all or ungroup.
- **Each bookmark** can have its own background color (10 presets or any color) and icon size (50% to 150%).
- **Popular sites**: 242 well-known sites in 14 groups, with a search box. One press adds a site as a bookmark. It opens from the Add bookmark form and from Bookmarks in settings.
- **Ready-made icons** for 190 of those sites: a one-color icon on the site's color. A bookmark's form offers it when its address is one of them. The drawings ship with Nex Tab, so nothing is fetched. See the note on logos below.
- **Page size**: Auto (default) makes the welcome message, bar and bookmarks bigger on large screens; Normal, Large (125%) and Larger (150%) fix the size.
- **Extras**: number keys, paste to add, site shortcuts (`gh react`), time-of-day colors, colors from your
  photo, zen mode, a share code for your look, a backup file (with your uploaded icons), Find a setting at the
  top of the settings panel, and a storage meter that warns before Chrome's 100 KB of sync space runs out.
- **Theme builder** (Nex-Theme, under More): builds a real Chrome theme for the window around the page (frame, tabs, toolbar,
  address bar) from 12 presets or one color, in light or dark, with contrast, toolbar and frame options, any of
  the 24 theme colors set by hand, and a Match this page button. Every text color meets a contrast target. It
  downloads a small ZIP that you load once from `chrome://extensions`, because Chrome lets no extension recolor
  its window directly. The builder loads only when the tab opens.
- **Widgets** in six shapes (Circle, Pill, Small, Medium, Large, Extra large) on a grid, each with its own
  designs and six styles (Card, Tinted, Solid, Clear, Photo, Pattern) and colors: clock, multi-city clock,
  calendar, notes, sticky notes, birthdays and events, to-do, today's focus, countdown, Pomodoro timer, habit
  dots, calculator (with units), water and breaks, weather, moon and sun, prayer times, exchange rate, recently
  closed, most visited, reading list, quote or word of the day, your own lines, year progress, project links, timetable and colors. The gallery shows each one in every shape before you add it.
  The to-do list holds up to four lists with due dates; the Pomodoro timer adds up your focus time and has a Focus screen; Project links can save the window's open tabs as a project; the timetable shows what is on now and next with a Join button; Colors copies a color as HEX, RGB or HSL and picks one from the screen.
  Drag one and it snaps to the nearest corner. Off by default; the page holds 8 small squares of widgets.

## How light it is

No background worker, no scripts on other sites, no third-party code, and no network requests unless you
open the free photo browser or turn on Daily photo (Wikimedia Commons, both off by default) or add the
Weather (Open-Meteo) or Exchange rate widget. See [PRIVACY.md](PRIVACY.md) for what each one sends. The page loads about 24 KB (compressed) at
first paint; the settings panel, editor, wallpaper, photo browser, dock, arrange mode and widget code load
only when used. `npm run size` enforces the budget in CI.

| Measure | Budget | Now |
| --- | --- | --- |
| First paint, compressed | 25 KB | ~24.8 KB |
| All code, compressed | 57 KB | ~55 KB |
| Folder card, loaded on the first press of a folder | 3 KB | ~2.2 KB |
| Bar list and tools (= sums, > commands), loaded on the first key typed | 5 KB | ~4.1 KB |
| Shortcut sheet and right-click menu, each loaded on first use | 1.5 KB each | ~1.2 KB each |
| Popular sites screen and list, loaded only when used | 4 KB and 5 KB | ~2.2 KB and ~3.4 KB |
| Wallpaper (photos), loaded only with Photo or the settings panel | 8 KB | ~8 KB |
| Wikimedia Commons code, loaded only for a daily photo or the photo browser | 2 KB | ~2 KB |
| Photo browser, loaded only when it opens | 6 KB | ~5 KB |
| Picked photo lists (12 categories, 24 file names each), one loaded for each category opened | 10 KB | ~9 KB |
| Dock, loaded only when it is on | 4 KB | ~3 KB |
| Arrange the page, loaded only when it opens | 4 KB | ~3 KB |
| Widgets, loaded only when one is on the page (one file per widget) | 78 KB | ~76 KB |
| Theme builder, loaded only when it opens from More | 10 KB | ~8 KB |
| Background processes, content scripts | 0 | 0 |
| Network requests | 0 unless the photo browser is open or Daily photo, Weather or Exchange rate is on | the same |
| Permissions | storage, search, favicon; optional sessions, tabs, topSites, asked only by the widgets that need them | the same |

## Try it

```sh
npm ci
npm run build
```

Then open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked** and pick the `dist`
folder. Open a new tab. Chrome asks once whether to keep the new page.

Don't load `public/` or the repository folder itself: they hold the sources, not the built page, so
Chrome stops with "File not found: newtab.html". Without Node, take `nex-tab-<version>.zip` from a CI
run's artifacts (or a release), unzip it, and load the unzipped folder.

## Develop

| Command | What it does |
| --- | --- |
| `npm run build` | Builds the extension into `dist/` |
| `npm run dev` | Rebuilds on every change (reload the tab to see it) |
| `npm run typecheck` / `npm run lint` | TypeScript strict mode and ESLint |
| `npm test` | Unit tests (Vitest): address-or-search rules, settings, look codes, widget data |
| `npm run test:e2e` | Page tests (Playwright) against the built extension in Chromium |
| `npm run size` | The weight budget. Fails when anything is over |
| `npm run zip` | Packs `dist/` into `release/nex-tab-<version>.zip` for the Web Store |

Every pull request runs all of these in GitHub Actions and attaches the installable zip.

## Layout

```
src/newtab.html      the page
src/boot.ts          first-paint script: sets the theme before anything paints
src/main.ts          search bar, bookmarks, page keys, sync
src/core/            pure logic: settings schema, address parsing, bookmarks, look code, storage
src/ui/              loaded on demand: settings panel, bookmark editor, photo, Theme tab
src/theme/           the Chrome theme builder: palette and contrast, PNG and ZIP writers, presets
src/widgets/         loaded on demand: the widget frame (widgets.ts, kit.ts) and one file per widget in w/
src/styles/          core.css at first paint; panel, editor and widget styles load with their code
docs/                decisions, audit results and the Web Store submission notes
store/               store screenshots and promo tile
```

Settings live in `chrome.storage.sync` (one object for settings, one per bookmark set, one per widget, one per project in Project links, one for the Theme tab's design), with
a `localStorage` copy so the first frame is right. With This computer only on, the same items live in `chrome.storage.local` instead. A custom photo stays on the device in IndexedDB.

## Privacy

Nex Tab collects nothing and sends nothing anywhere. See [PRIVACY.md](PRIVACY.md).

## Site icons and trademarks

The ready-made icons in `public/sites/` are the one-color drawings of [Simple Icons](https://simpleicons.org) 16.39.0,
a CC0 collection, copied unchanged by `npm run sites` from the list in `scripts/sites/site-list.txt`. Each one is a
trademark of its owner. Nex Tab uses it only as a shortcut to that owner's own site, and is not affiliated with,
sponsored by or endorsed by any of these sites. A brand owner who wants an icon removed can open an issue: clearing
the icon name on that site's line and running `npm run sites` removes the file.
