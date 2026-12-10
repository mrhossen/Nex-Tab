# Nex Tab privacy policy

_Last updated: 10 December 2026_

Nex Tab does not collect, sell or share any data. It makes no network requests of its own, except for
free photos from Wikimedia Commons (the photo browser and Daily photo), which stay off until you open
or turn them on, and the Weather and Exchange rate widgets, which ask only once you add them (see below).

**What it stores, and where**

- Your settings, bookmarks and widget contents are saved with Chrome's `storage.sync`. If you are signed
  in to Chrome with sync on, Chrome copies them to your other computers. Nex Tab's developer never sees
  them.
- Up to 12 photos you choose as a background, your own or free ones from the photo browser, are shrunk
  and saved on this computer only (IndexedDB), with the credit of each free photo. They never sync and
  never leave the device, unless you tick "Include photos" when you export a backup file, which you
  then keep yourself. Settings such as Fit, focus point, blur and which photo number is
  chosen sync like your other settings; the photos do not.
- An icon you upload for a bookmark is shrunk to 128 x 128 and saved on this computer only
  (`storage.local`). It never syncs and never leaves the device.
- A small copy of your look is kept in the page's local storage so the page paints correctly at once.
- A bookmarks file you import is read on this computer only and never uploaded or kept; only the links you
  choose to add are saved, like bookmarks you add by hand. A page's own background and its schedule sync
  with your pages.
- Folders sync like your bookmarks, each folder as its own item. Cover (the eye button) is kept in the
  page's local storage on this computer only, and never syncs.
- **This computer only** (Settings, Privacy) keeps your settings, bookmarks and widget contents in
  `storage.local` on this computer instead of `storage.sync`, so Chrome does not copy them to your other
  computers. Turning it on copies them here; the copy already in Chrome sync stays until you press
  "Remove it" on the same screen. Turning it off copies them back to Chrome sync and clears this
  computer's copy. The choice itself is kept on this computer only.

**Offline switch**

- **Offline** (Settings, Privacy) stops every request Nex Tab could make on this computer: Daily photo,
  the photo browser, Weather and Exchange rate. They keep showing their last copy. The choice is kept on
  this computer only and never syncs.

**Permissions**

- Always: `storage` (to keep your settings), `search` (to search with your default engine) and
  `favicon` (to show icons Chrome already has).
- Only if you allow them, when you add the widget that needs them: `sessions` and `tabs` for Recently
  closed tabs, `topSites` for Most visited. Settings, Privacy lists the ones you allowed and gives each a
  Remove button.

**What it reads**

- Text you type in the search bar goes to your default search engine through Chrome's own search API,
  exactly as if you typed it in Chrome's address bar. Nex Tab does not read or keep it.
- Site icons for your bookmarks come from Chrome's local icon store (the `favicon` permission). This
  reads icons Chrome already has; it does not contact the sites.

**Free photos from Wikimedia Commons (optional, off by default)**

Nex Tab can show free photos from Wikimedia Commons in two ways. Both are off until you use them, and
both talk to Wikimedia only: `commons.wikimedia.org` for the list of photos and their credits, and
`upload.wikimedia.org` and `thumb.wikimedia.org` for the pictures themselves.

- **Browse free photos.** The first time you open the photo browser it tells you that photos come from
  Wikimedia and waits for you to continue. After that, opening a category asks Wikimedia about that
  category's photos and loads their small pictures. "More from Wikimedia" asks for more photos in the
  category. Words you type in the browser's search box are sent to Wikimedia to find photos, and are
  not kept. When you choose "Use this photo", that one photo is downloaded at screen size, shrunk and
  saved in your photos on this computer with its credit. Nothing is downloaded before you open the
  browser.
- **Daily photo.** With Daily photo set to Picture of the day or to a category, Nex Tab downloads one
  picture a day: it asks Wikimedia about today's file, then downloads it at screen size.
- Like any website you visit, Wikimedia sees your computer's IP address and browser type. Nothing else
  is sent: no settings, bookmarks, account or identifier. Requests are made without cookies or a
  referrer. See the Wikimedia privacy policy at
  https://foundation.wikimedia.org/wiki/Policy:Privacy_policy.
- The daily picture, photos you chose, their credits and, for up to a week, the list of extra photos
  you loaded in a category are kept on this computer (IndexedDB and local storage) and reused offline.
- Every free photo keeps its title, author and licence. A small camera icon in the corner shows them
  when you point at it and opens the photo's page on Wikimedia Commons; the Look tab shows them too. Only
  photos in the public domain or under a CC0, CC BY or CC BY-SA licence are offered. Photos under
  "More from Wikimedia" and in search results come straight from Wikimedia and are not reviewed by
  Nex Tab.
- While Daily photo is off, the photo browser is closed, and no Weather or Exchange rate widget is on
  the page, Nex Tab makes no network requests at all.

**Weather widget (optional)**

- Once you add Weather and pick a city, Nex Tab asks Open-Meteo (`api.open-meteo.com`) for that place's
  forecast, at most once every 30 minutes. It sends only the place's latitude and longitude, rounded to
  about a kilometre. When you search for a city, the name you type and your browser's language go to
  Open-Meteo's place search (`geocoding-api.open-meteo.com`). Open-Meteo sees your IP address, as any
  website would. See https://open-meteo.com/en/terms.
- The last forecast is kept on this computer (`storage.local`) so it shows offline. The city you chose
  syncs like your other widget settings.

**Exchange rate widget (optional)**

- Once you add Exchange rate, Nex Tab downloads the day's rates against the US dollar from the source
  you pick: ExchangeRate-API (`open.er-api.com`, the default), the free Currency API on jsDelivr
  (`cdn.jsdelivr.net`) or the European Central Bank's rates through Frankfurter (`api.frankfurter.app`).
  The request is the same for everyone: it does not name your currencies or amounts. The source sees
  your IP address, as any website would.
- The rates, and one rate a day for 14 days to draw the chart, are kept on this computer
  (`storage.local`).

All of these requests are made without cookies or a referrer. Removing the widget deletes its kept
copies.

**Permissions**

- `storage`: to save your settings, bookmarks and widgets.
- `search`: to send searches to your default search engine.
- `favicon`: to show each bookmark's site icon.

Three optional permissions are asked for only when you add the widget that needs them, and are given
back when you remove it:

- `sessions` and `tabs`: Recently closed lists the tabs and windows you closed and reopens one when you
  click it. The list is read when the page draws and is not kept.
- `tabs`: Save open tabs, in Project links, asks for it the first time you press it. It then reads the
  addresses and titles of the web pages open in that window, once, and saves them as a project like any
  other. Settings, Privacy can give the permission back.
- `topSites`: Most visited shows Chrome's own list of your most visited sites. Sites you hide are kept
  in your widget settings. The first-run card's "Add your most visited" button asks for it too, reads the
  list once to add those sites as bookmarks, and gives the permission back right after.

The Colors widget's Pick from screen uses Chrome's eyedropper: it reads the color of the one spot you
click, and only after you press the button. The Timetable widget never goes online; a join link opens only
when you press Join.

Nex Tab has no background process, no access to the websites you visit, no analytics and no ads.
Free photos, Weather and Exchange rate need no extra permission, because these services allow
requests from any page.
Removing the extension removes everything it stored on this computer.

Questions: open an issue at https://github.com/mrhossen/NexChome/issues.
