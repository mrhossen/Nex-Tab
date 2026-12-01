# Chrome Web Store listing (build step 14)

Paste these into the Developer Dashboard. Assets are in `store/`.

**Name:** NexChrome (see the naming risk in `policy-review.md` before submitting)

**Summary (132 characters max):**
A calm new tab: one search bar, your own bookmarks, and an optional frosted glass look. No tracking, no network.

**Category:** Tools (Productivity)

**Language:** English

## Description

NexChrome replaces the new tab page with something quiet: one search bar, the sites you choose, and nothing else unless you ask for it.

• Search or type an address. Searches go to your default search engine, the same one Chrome's address bar uses.
• Your bookmarks, added by hand with the + button. Each shows the site's own icon, or a colored letter. Keep up to 3 sets, such as Home and Work.
• Two looks. Minimal, in light and dark. Or Glass: frosted panels over 7 soft backgrounds in 12 colors, or your own photo.
• A welcome line, such as "Good morning, Sam", that follows the time of day. Turn it off any time.
• Small extras: press 1–9 to open a bookmark, paste a link to add it, type "gh react" to search a site, colors that follow the time of day, zen mode, and a code to share your look.
• Optional widgets you can drag and resize: sticky notes, a to-do list, today's focus, countdowns, a focus timer, habit dots, your own lines and year progress.

Light by design. NexChrome has no background process, never runs on the websites you visit, and makes no network requests. The page loads about 15 KB at first paint.

Private by design. Your settings and bookmarks sync through your own Chrome account. A photo you add stays on your computer. Nothing is collected or sent anywhere.

When you open your first new tab, Chrome asks whether to keep the new page. Choose Keep it. Only one extension can control the new tab, so turn off any other new tab extension first.

Google Chrome is a trademark of Google LLC.

## Assets

| Asset | File | Size |
| --- | --- | --- |
| Store icon | `public/icons/icon128.png` | 128 × 128 |
| Screenshots | `store/screenshots/1-minimal.png` … `5-dark.png` | 1280 × 800 |
| Small promo tile | `store/promo-small.png` | 440 × 280 |

Regenerate the icons and promo tile with `npm run icons`, and screenshots with
`SHOTS=store/screenshots npm run test:e2e -- screens` (then pick and rename).

## Privacy tab

**Single purpose:** Replaces the new tab page with a search bar and the person's own bookmarks.

**Permission justifications:**
- `storage`: saves the person's settings, bookmarks and widgets, and syncs them through their Chrome account.
- `search`: sends text typed in the search bar to the person's default search engine with the chrome.search API.
- `favicon`: shows each bookmark's website icon from Chrome's local icon store. No network request is made.

**Remote code:** No, I am not using remote code.

**Data usage:** The extension does not collect any of the listed data types. Tick all three certifications
(not sold, not used for unrelated purposes, not used for creditworthiness).

**Privacy policy URL:** https://github.com/mrhossen/NexChome/blob/main/PRIVACY.md
