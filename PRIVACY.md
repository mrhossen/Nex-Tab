# Nex Tab privacy policy

_Last updated: 1 December 2026_

Nex Tab does not collect, sell or share any data. It makes no network requests of its own.

**What it stores, and where**

- Your settings, bookmarks and widget contents are saved with Chrome's `storage.sync`. If you are signed
  in to Chrome with sync on, Chrome copies them to your other computers. Nex Tab's developer never sees
  them.
- A photo you choose as a background is shrunk and saved on this computer only (IndexedDB). It never
  syncs and never leaves the device.
- An icon you upload for a bookmark is shrunk to 128 x 128 and saved on this computer only
  (`storage.local`). It never syncs and never leaves the device.
- A small copy of your look is kept in the page's local storage so the page paints correctly at once.

**What it reads**

- Text you type in the search bar goes to your default search engine through Chrome's own search API,
  exactly as if you typed it in Chrome's address bar. Nex Tab does not read or keep it.
- Site icons for your bookmarks come from Chrome's local icon store (the `favicon` permission). This
  reads icons Chrome already has; it does not contact the sites.

**Permissions**

- `storage`: to save your settings, bookmarks and widgets.
- `search`: to send searches to your default search engine.
- `favicon`: to show each bookmark's site icon.

Nex Tab has no background process, no access to the websites you visit, no analytics and no ads.
Removing the extension removes everything it stored on this computer.

Questions: open an issue at https://github.com/mrhossen/NexChome/issues.
