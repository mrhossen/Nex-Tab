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

## Themes (Nex-Theme plan, phase 1)

Nex Tab takes in the Nex-Theme plan (Rahat, 2 December 2026). A theme is the look part of the settings: style,
appearance, tone, your own color, background and palette (with a separate pair for dark mode), glass, and the
bookmark look. It is not a second settings store: applying a theme just sets those settings, so the first-paint
cache and sync work as before. Twelve built-in themes; up to 12 of your own sync as one `themes` item. A theme
file (`*.nextheme.json`) moves one theme; the backup file carries all of yours.

Your own color is one seed. CSS derives the accent with relative color syntax at the lightness and chroma
each scheme already uses, so light and dark stay readable without JavaScript at first paint. The panel still
checks the contrast of button text on it and warns under 4.5 to 1. True black forces dark. The all-code budget
is 55 KB (Rahat's call, 2 December 2026) to make room for the Studio and the theme exporter.

## Studio in the side panel (phase 2)

The Studio is the new tab page itself opened as `newtab.html?studio` in Chrome's side panel (`studio.html` only
redirects, because extension pages may not run inline scripts). In Studio mode the page shows only the settings,
which stay open. Every change goes to sync storage as before, so each open new tab updates at once. No second
editor to keep in step, and the Studio costs about 0.6 KB. The toolbar button opens it through
`sidePanel.setPanelBehavior`, set from the new tab page, so there is still no background worker. The settings
panel has a button to move into the side panel. Adds the `sidePanel` permission, which shows no install warning.

## Window colors (phase 3)

Chrome has no API to recolor the window frame, so the Look tab offers two routes. Quick: copy the main color
and paste it into Customize Chrome. Exact: download a theme package (`nex-tab-theme.zip`, one manifest with
the 24 color keys from Chromium's `browser_theme_pack.cc`, under 2 KB) and load it unpacked. The colors come
from what the page actually shows (the wallpaper's base color or the page background, the text and the
accent), and text keys fall back to black or white when they would drop under 4.5 to 1. A browser test loads
the downloaded package into Chrome to prove it is valid. Theme images (frame and toolbar pictures) are not
exported yet. The exporter is its own 1.5 KB chunk, loaded only when used, with its own small ZIP writer.
Per-site tab colors are not possible in Chrome and are not attempted.
