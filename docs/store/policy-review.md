# Web Store policy review (build step 15)

A check of the extension against the Chrome Web Store rules, done on 1 December 2026.

| Rule | Status | Notes |
| --- | --- | --- |
| New tab pages that offer web search must respect the user's search settings by using the Chrome Search API | Pass | All searches go through `chrome.search.query` (`src/core/nav.ts`). |
| Single purpose | Pass | Everything on the page serves the new tab. Widgets are off by default. |
| Minimum permissions | Pass | `storage`, `search`, `favicon`. No host permissions, no `tabs`, no `bookmarks`, no `history`. |
| No remote code, no eval | Pass | Default Manifest V3 CSP. `npm run size` fails the build on `eval` or `new Function`. |
| No network requests / data collection | Pass | Disclosed as "collects nothing". `PRIVACY.md` is the policy. |
| Page title "New Tab" | Pass | `src/newtab.html`. |
| Site shortcuts | Risk, low | A shortcut opens a site's own search page only for 8 specific sites (GitHub, YouTube, Wikipedia, Reddit, Stack Overflow, Amazon, npm, MDN). None is a general search engine. Any other site is searched through the default engine with `site:`. If a reviewer objects, delete the table in `src/core/bookmarks.ts` (`SITE_SEARCH`) and every shortcut falls back to `site:` search. |
| Name uses a Google trademark | **Risk, decide before submitting** | The branding guidelines say: "Don't use any Google trademarks or any confusingly similar marks as the name of your extension", without written permission. Chrome is a Google trademark, and "NexChrome" contains it. Options: submit as is and risk a rejection; or list it under a name without "Chrome" (for example "Nex New Tab"), keeping NexChrome only as a project name. The description already uses the allowed form, "Google Chrome is a trademark of Google LLC." |
| Keep-or-change-back prompt | Expected | Chrome shows it on the first new tab after install; the listing tells people to choose Keep it. |

## Submission steps

1. `npm ci && npm run check && npm run zip` (or download the zip from the latest CI run on `main`).
2. Do the hand checks at the end of `docs/audit.md`.
3. Developer Dashboard → New item → upload `release/nexchrome-<version>.zip`.
4. Fill the Store listing and Privacy tabs from `listing.md`, then submit for review.

Submitting needs your developer account (one-time $5 fee) and is not something the build can do for you.
