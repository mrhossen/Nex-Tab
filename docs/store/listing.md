# Chrome Web Store listing (build step 14)

Paste these into the Developer Dashboard. Assets are in `store/`.

**Name:** Nex Tab

**Summary (132 characters max):**
A calm new tab: one search bar, your own bookmarks, and an optional frosted glass look with your photos. No tracking.

**Category:** Tools (Productivity)

**Language:** English

## Description

Nex Tab replaces the new tab page with something quiet: one search bar, the sites you choose, and nothing else unless you ask for it.

• Search or type an address. Searches go to your default search engine, the same one Chrome's address bar uses.
• Your bookmarks, added by hand with the + button. Each shows the site's own icon, or a colored letter. Popular sites lists 239 well-known sites in 14 groups with a search box, and one press adds one. 187 of them come with a ready-made one-color icon on the site's color. Keep up to 6 pages, such as Home and Work, each with its own bookmarks, widgets and layout. A thin bar on the left switches them by click, scroll or keyboard, shown as dots, icons, numbers or letters.
• Two looks. Minimal, in light and dark. Or Glass: frosted panels over 7 soft backgrounds in 12 colors, 20 dark scenes, or up to 12 photos, your own or free ones, with Fill or Fit, a focus point, blur, a dark mode photo and a new photo each day or each tab.
• A welcome line, such as "Good morning, Sam", that follows the time of day. Turn it off any time.
• Small extras: press 1–9 to open a bookmark, paste a link to add it, type "gh react" to search a site, colors that follow the time of day, zen mode, and a code to share your look.
• Free photos from Wikimedia Commons in 12 categories: Nature, City, Animals, Travel, Food, Sports, Technology, Space, Flowers, Architecture, Art and Night. Browse, search, pick one, and it is saved on your computer with its credit. Or let Daily photo bring a new one each day, from Wikimedia's picture of the day or a category you choose. Both are off until you use them.
• Optional widgets you can drag and resize, in up to five shapes each: clocks and world clocks, a calendar and events, sticky notes, a to-do list, today's focus, countdowns, a Pomodoro timer, habit dots, a calculator with unit conversion, water and breaks, weather, moon and sun, prayer times, exchange rates, recently closed tabs, most visited sites, a reading list, a quote or word of the day, your own lines and year progress. A gallery shows each one before you add it.

Light by design. Nex Tab has no background process, never runs on the websites you visit, and makes no network requests unless you open the free photo browser, turn on Daily photo or add the Weather or Exchange rate widget. The page loads about 24 KB at first paint.

Private by design. Your settings and bookmarks sync through your own Chrome account. Photos you add stay on your computer. Nothing is collected. Nex Tab makes a request only for free photos (the photo browser and Daily photo, both off until you use them, from Wikimedia Commons; words you type in its photo search go to Wikimedia), Weather (Open-Meteo, sent only the rounded location of the city you pick) and Exchange rate (the day's public rates). Each service sees your IP address, as any website would. Recently closed and Most visited ask Chrome's permission when you add them and give it back when you remove them.

When you open your first new tab, Chrome asks whether to keep the new page. Choose Keep it. Only one extension can control the new tab, so turn off any other new tab extension first.

Google Chrome is a trademark of Google LLC. The site icons are trademarks of their owners, shown only as shortcuts to their sites. Nex Tab is not affiliated with or endorsed by any of them.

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
- `sessions` and `tabs` (optional, asked only when the person adds the Recently closed widget, removed with it): list recently closed tabs and windows and reopen one on click.
- `topSites` (optional, asked only when the person adds the Most visited widget, removed with it, or presses "Add your most visited" on the first-run card, removed right after): show Chrome's list of most visited sites, or add them as bookmarks once.

**Remote code:** No, I am not using remote code. (The photo browser and Daily photo download images, file names and credit text from Wikimedia Commons; Weather and Exchange rate download JSON data. Never code.)

**Data usage:** The extension does not collect any of the listed data types. The photo browser and Daily photo, both off until the person uses them, fetch public images and their credits from Wikimedia Commons. They send nothing about the person; words typed in the photo search go to Wikimedia to find photos and are not stored or seen by the developer. The optional Weather widget sends the rounded coordinates of the city the person picks to Open-Meteo to get a forecast; it is not stored or used by the developer. Exchange rate fetches the same public rate list for everyone. Tick all three certifications
(not sold, not used for unrelated purposes, not used for creditworthiness).

**Privacy policy URL:** https://github.com/mrhossen/NexChome/blob/main/PRIVACY.md
