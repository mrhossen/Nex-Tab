# Weight and quality audit (build step 13)

Measured on 1 December 2026 with the build in this branch, in Chromium 158 (headless, Linux).

## Weight budget

| Measure | Budget | Measured | How it is checked |
| --- | --- | --- | --- |
| Background processes | 0 | 0 | `npm run size` fails if the manifest has `background` |
| Scripts injected into websites | 0 | 0 | no `content_scripts` or host permissions (checked by `npm run size`) |
| Network requests | 0 | 0 | `npm run size` scans the build for fetch, XHR, WebSocket, beacons; page tests run with all web traffic stubbed |
| Code at first paint, compressed | 25 KB | 14.7 KB | `npm run size` (page, first-paint script, main script and styles) |
| All code, compressed | 40 KB | 32.7 KB | `npm run size` |
| Third-party libraries in the bundle | 0 | 0 | no runtime dependencies in `package.json` |
| CPU when idle | none | none | no timers unless zen mode (one 3.5 s timeout) or a running focus timer (1 per second, only while visible) |
| Blurred elements | 0 Minimal, ≤10 Glass | 0 Minimal, 5 Glass with 3 widgets | `tests/e2e/perf.spec.ts` |
| JS memory per new tab | at or below Chrome's own | 0.9 MB (Minimal or Glass), 0.94 MB with 3 widgets; Chrome's new tab page: 5.3 MB | `PERF=1 npm run test:e2e -- perf` |
| DOM nodes | | 259 with 12 bookmarks; Chrome's new tab page: 2,782 | same |
| First contentful paint | | 60 ms Minimal, 100 ms Glass; Chrome's new tab page: 136 ms | same |

## Quality bars

| Check | Result |
| --- | --- |
| No flash of the wrong theme | The first-paint script sets the theme before the page's own code runs; a page test reloads and reads the theme at `interactive`. |
| Contrast at least 4.5:1 | Minimal: muted text 4.9:1 (light), 7.3:1 (dark); accent buttons 5.9:1. Glass: lowest 5.2:1 across all 84 looks (`scripts/contrast.py`). |
| Keyboard | Bar: `/`, Cmd/Ctrl+K, Enter, Cmd/Alt+Enter, Esc. Tiles: Tab, Alt+arrows to reorder, 1–9. Sets: ← →. Widgets: arrow keys move and resize, Shift for bigger steps. Panel: Esc closes, focus returns to the gear. |
| Reduced transparency, more contrast, reduced motion | CSS fallbacks from the plan are in `core.css`. |
| Tests | 66 unit tests, 28 page tests. |

## Still to check by hand before submission

These need a real desktop Chrome, which CI does not have:

1. **Focus setting** on macOS and Windows: with it on, Cmd+T / Ctrl+T then typing should go to our bar.
2. **Glass on integrated graphics**: open the panel with Glass and 3 widgets; it should slide smoothly.
3. **Task Manager**: Chrome menu → More tools → Task manager, compare the Nex Tab tab with a normal one.
4. **Sync across two computers**: a bookmark and a widget added on one show up on the other.
5. **Site icons** for sites you have visited show the real icon; an unvisited site shows its letter.
6. **Free photos against live Wikimedia** (0.15.0): in Look, Background, choose Browse free photos, open two
   categories, choose More from Wikimedia, search for a word, and use one photo; it should become the background
   with its credit. Then set Daily photo to Picture of the day and to a category and open a new tab each time.
   The build machine cannot reach Wikimedia, so the page tests use recorded replies.
