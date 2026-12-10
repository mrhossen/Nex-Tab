import { expect, go, seed, test } from './fixtures';

// 0.24.0: a background for one page, a page that opens by itself, Import file, and drop a link to add it.
test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\//, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub</title>ok' }));
});

const bm = (name: string, url: string) => ({ name, url });
const sync = (page: import('@playwright/test').Page) => page.evaluate(() => chrome.storage.sync.get(null));
const TWO = {
  settings: { theme: 'glass', bg: 'glow' },
  pages: [{ n: 0 }, { n: 1 }],
  set0: { name: 'Home', items: [bm('H', 'https://h.example.com')] },
  set1: { name: 'Work', items: [bm('W', 'https://w.example.com')] },
};

test.describe('0.24.0', () => {
  test('Only on this page gives the page on screen its own background, from the first frame', async ({ newtab }) => {
    await seed(newtab, TWO);
    await expect(newtab.locator('#pgRail .pg-mark[data-n]')).toHaveCount(2);
    await newtab.locator('#pgRail .pg-mark[data-n="1"]').click();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['W']);
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await expect(newtab.locator('#pgLook')).not.toBeChecked();
    await newtab.click('label[for="pgLook"]');
    await expect(newtab.locator('#pgLook')).toBeChecked();
    await newtab.click('#bgKind-s + label');
    await newtab.click('label[for="bg-ocean"]');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'ocean');
    await newtab.waitForTimeout(400);
    let all = await sync(newtab);
    expect((all.pages as { look?: { bg: string } }[])[1].look?.bg).toBe('ocean');
    expect((all.settings as { bg: string }).bg).toBe('glow');
    // The other page keeps the shared background.
    await newtab.keyboard.press('Escape');
    await newtab.locator('#pgRail .pg-mark[data-n="0"]').click();
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'glow');
    await newtab.locator('#pgRail .pg-mark[data-n="1"]').click();
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'ocean');
    // A new tab on that page paints its background in the first frame, before any page code runs.
    await newtab.reload({ waitUntil: 'commit' });
    await newtab.waitForSelector('#wall[data-bg]', { state: 'attached' });
    expect(await newtab.evaluate(() => document.getElementById('wall')!.dataset.bg)).toBe('ocean');
    // Turned off, the page shares the background again.
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await expect(newtab.locator('#pgLook')).toBeChecked();
    await newtab.click('label[for="pgLook"]');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'glow');
    await newtab.waitForTimeout(400);
    all = await sync(newtab);
    expect((all.pages as { look?: unknown }[])[1].look).toBeUndefined();
  });

  test('a page with a schedule opens by itself in its hours, and the last chosen page comes back after', async ({ newtab }) => {
    await seed(newtab, TWO);
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['H']);
    await newtab.click('#gear');
    await go(newtab, 'pages');
    const clock = newtab.locator('#pgList [data-n="1"] .pg-at');
    await expect(clock).toHaveAttribute('aria-expanded', 'false');
    await clock.click();
    await expect(clock).toHaveAttribute('aria-expanded', 'true');
    await expect(newtab.locator('.pg-at-box')).toBeVisible();
    // Weekdays from 9 to 5 to begin with; this test makes it every day, all day.
    await expect(newtab.locator('.pg-days [aria-pressed="true"]')).toHaveCount(5);
    await newtab.click('label[for="pgAtOn"]');
    await newtab.getByRole('button', { name: 'Saturday' }).click();
    await newtab.getByRole('button', { name: 'Sunday' }).click();
    await newtab.getByLabel('Start time').fill('00:00');
    await newtab.getByLabel('End time').fill('23:59');
    await expect(newtab.locator('.pg-at-box .note')).toContainText('A new tab opens on Work at these times');
    await expect(clock).toHaveAttribute('data-on', '');
    await newtab.waitForTimeout(400);
    expect((await sync(newtab)).pages).toEqual([{ n: 0 }, { n: 1, at: { d: 127, s: 0, e: 1439 } }]);
    // A new tab opens on Work, from the first frame.
    await newtab.reload();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-sp', '1');
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['W']);
    // Choosing Home still works, and the next tab in the hours opens on Work again.
    await newtab.locator('#pgRail .pg-mark[data-n="0"]').click();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['H']);
    await newtab.reload();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['W']);
    // Off again: a new tab opens on the page last chosen, Home.
    await newtab.click('#gear');
    await go(newtab, 'pages');
    await clock.click();
    await newtab.click('label[for="pgAtOn"]');
    await expect(clock).not.toHaveAttribute('data-on', '');
    await newtab.waitForTimeout(400);
    await newtab.reload();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['H']);
    await expect(newtab.locator('#stage')).not.toHaveAttribute('data-sp');
  });

  const FILE = `<!DOCTYPE NETSCAPE-Bookmark-file-1>
<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">
<TITLE>Bookmarks</TITLE>
<H1>Bookmarks</H1>
<DL><p>
    <DT><H3 PERSONAL_TOOLBAR_FOLDER="true">Bookmarks bar</H3>
    <DL><p>
        <DT><A HREF="https://h.example.com/">Already here</A>
        <DT><A HREF="https://github.com/">GitHub</A>
        <DT><A HREF="javascript:alert(1)">Not a web link</A>
        <DT><H3>Dev</H3>
        <DL><p>
            <DT><A HREF="https://developer.mozilla.org/">MDN</A>
            <DT><A HREF="https://web.dev/">web.dev</A>
        </DL><p>
    </DL><p>
</DL><p>
`;
  test('Import file lists the folders in a bookmarks file, adds one here or as a folder, with Undo', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('H', 'https://h.example.com')] } });
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['H']);
    await newtab.click('#gear');
    await go(newtab, 'bookmarks');
    const input = newtab.locator('#bmImportFile');
    await input.setInputFiles({ name: 'notes.html', mimeType: 'text/html', buffer: Buffer.from('<html><a href="https://a.com">a</a></html>') });
    await expect(newtab.locator('#bmImportList .note')).toContainText('That is not a bookmarks file');
    await input.setInputFiles({ name: 'bookmarks.html', mimeType: 'text/html', buffer: Buffer.from(FILE) });
    const rows = newtab.locator('#bmImportList .imp-list li');
    await expect(rows).toHaveCount(2);
    await expect(rows.locator('.imp-name')).toHaveText(['Bookmarks bar', 'Dev']);
    await rows.nth(0).getByRole('button', { name: 'Add here' }).click();
    const say = newtab.locator('#bmImportList > .note');
    await expect(say).toContainText('Added 1 link. 1 was already here.');
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['H', 'GitHub']);
    await say.getByRole('button', { name: 'Undo' }).click();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['H']);
    await rows.nth(1).getByRole('button', { name: 'As a folder' }).click();
    await expect(say).toContainText('Made the folder Dev with 2 links.');
    await expect(newtab.locator('#tiles .tile-folder .tile-name')).toHaveText('Dev');
    await newtab.waitForTimeout(400);
    const all = await sync(newtab), key = Object.keys(all).find((k) => k.startsWith('f_'))!;
    expect((all[key] as { items: { url: string }[] }).items.map((b) => b.url)).toEqual(['https://developer.mozilla.org', 'https://web.dev']);
  });

  test('a link dropped on the page opens the add form with it filled in', async ({ newtab }) => {
    await expect(newtab.locator('#stage')).toBeVisible();
    await newtab.evaluate(() => import(new URL('assets/later.js', location.href).href));
    const dropped = await newtab.evaluate(() => {
      const dt = new DataTransfer();
      dt.setData('text/uri-list', '# a comment\r\nhttps://example.org/some/page');
      const stage = document.getElementById('stage')!;
      const over = new DragEvent('dragover', { dataTransfer: dt, bubbles: true, cancelable: true });
      stage.dispatchEvent(over);
      stage.dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }));
      return over.defaultPrevented;
    });
    expect(dropped).toBe(true);
    await expect(newtab.locator('#editor')).toBeVisible();
    await expect(newtab.locator('#bmUrl')).toHaveValue('example.org/some/page');
  });
});
