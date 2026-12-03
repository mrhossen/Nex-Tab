# Nex Tab privacy policy

_Last updated: 3 December 2026_

Nex Tab does not collect, sell or share any data. It makes no network requests of its own, except for
Photo of the day, which is off unless you turn it on, and the Weather and Exchange rate widgets, which
ask only once you add them (see below).

**What it stores, and where**

- Your settings, bookmarks and widget contents are saved with Chrome's `storage.sync`. If you are signed
  in to Chrome with sync on, Chrome copies them to your other computers. Nex Tab's developer never sees
  them.
- Up to 6 photos you choose as a background are shrunk and saved on this computer only (IndexedDB).
  They never sync and never leave the device, unless you tick "Include photos" when you export a backup
  file, which you then keep yourself. Settings such as Fit, focus point, blur and which photo number is
  chosen sync like your other settings; the photos do not.
- An icon you upload for a bookmark is shrunk to 128 x 128 and saved on this computer only
  (`storage.local`). It never syncs and never leaves the device.
- A small copy of your look is kept in the page's local storage so the page paints correctly at once.

**What it reads**

- Text you type in the search bar goes to your default search engine through Chrome's own search API,
  exactly as if you typed it in Chrome's address bar. Nex Tab does not read or keep it.
- Site icons for your bookmarks come from Chrome's local icon store (the `favicon` permission). This
  reads icons Chrome already has; it does not contact the sites.

**Photo of the day (optional, off by default)**

- With Photo of the day turned on, Nex Tab downloads one picture a day from Wikimedia Commons
  (`commons.wikimedia.org` and `upload.wikimedia.org`): it asks which file is today's picture, then
  downloads it at screen size. Like any website you visit, Wikimedia sees your computer's IP address
  and browser type. Nothing else is sent: no settings, bookmarks, account or identifier. Requests are
  made without cookies or a referrer. See the Wikimedia privacy policy at
  https://foundation.wikimedia.org/wiki/Policy:Privacy_policy.
- The picture and its credit are kept on this computer (IndexedDB and local storage) and reused offline.
- While the switch is off, and no Weather or Exchange rate widget is on the page, Nex Tab makes no
  network requests at all.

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
- `topSites`: Most visited shows Chrome's own list of your most visited sites. Sites you hide are kept
  in your widget settings.

Nex Tab has no background process, no access to the websites you visit, no analytics and no ads.
Photo of the day, Weather and Exchange rate need no extra permission, because these services allow
requests from any page.
Removing the extension removes everything it stored on this computer.

Questions: open an issue at https://github.com/mrhossen/NexChome/issues.
