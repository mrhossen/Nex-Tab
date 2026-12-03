# Web Store policy review (build step 15)

A check of the extension against the Chrome Web Store rules, done on 1 December 2026 and again for 0.12.0 on 3 December 2026.

| Rule | Status | Notes |
| --- | --- | --- |
| New tab pages that offer web search must respect the user's search settings by using the Chrome Search API | Pass | All searches go through `chrome.search.query` (`src/core/nav.ts`). |
| Single purpose | Pass | Everything on the page serves the new tab. Widgets are off by default. |
| Minimum permissions | Pass | `storage`, `search`, `favicon`. Optional `sessions`, `tabs` and `topSites`, asked only when Recently closed or Most visited is added and removed with the widget. No host permissions, no `bookmarks`, no `history`. `npm run size` fails on any other optional permission. |
| No remote code, no eval | Pass | Default Manifest V3 CSP. `npm run size` fails the build on `eval` or `new Function`. |
| Network requests / data collection | Pass | Collects nothing. One opt-in request, Photo of the day (off by default), goes to Wikimedia Commons with no user data, no cookies and no referrer; the switch, `PRIVACY.md` and the listing say Wikimedia sees the IP address. Weather (Open-Meteo, the chosen city's rounded coordinates) and Exchange rate (the same public USD rate list for everyone) ask only once the widget is added; `PRIVACY.md` names each host. `npm run size` allows `fetch` only in `photo.js` (Wikimedia hosts) and the widgets' `net.js` (its five listed hosts). |
| Page title "New Tab" | Pass | `src/newtab.html`. |
| Site shortcuts | Risk, low | A shortcut opens a site's own search page only for 8 specific sites (GitHub, YouTube, Wikipedia, Reddit, Stack Overflow, Amazon, npm, MDN). None is a general search engine. Any other site is searched through the default engine with `site:`. If a reviewer objects, delete the table in `src/core/bookmarks.ts` (`SITE_SEARCH`) and every shortcut falls back to `site:` search. |
| Name without a Google trademark | Pass | Listed as "Nex Tab" (chosen by Rahat, 2026-12-01). The name has no "Chrome" in it, so the branding rule against Google trademarks in extension names no longer applies. The description keeps "Google Chrome is a trademark of Google LLC." |
| Keep-or-change-back prompt | Expected | Chrome shows it on the first new tab after install; the listing tells people to choose Keep it. |

## Submission steps

1. `npm ci && npm run check && npm run zip` (or download the zip from the latest CI run on `main`).
2. Do the hand checks at the end of `docs/audit.md`.
3. Developer Dashboard → New item → upload `release/nex-tab-<version>.zip`.
4. Fill the Store listing and Privacy tabs from `listing.md`, then submit for review.

Submitting needs your developer account (one-time $5 fee) and is not something the build can do for you.
