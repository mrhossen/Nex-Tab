import { expect, go, seed, test } from './fixtures';

// 0.20.0: folders, Cover and Undo after removing a bookmark.
test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\//, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub</title>ok' }));
});

const bm = (name: string, url: string, key?: string) => ({ name, url, ...(key ? { key } : {}) });
const three = { name: 'Home', items: [bm('A', 'https://a.example.com'), bm('B', 'https://b.example.com', 'bb'), bm('C', 'https://c.example.com')] };
const sync = (page: import('@playwright/test').Page) => page.evaluate(() => chrome.storage.sync.get(null));
const folderOf = (all: Record<string, unknown>) => Object.keys(all).find((k) => k.startsWith('f_'))!;
/** A folder holding B and C, then A on its own. */
async function withFolder(page: import('@playwright/test').Page): Promise<void> {
  await seed(page, { set0: { name: 'Home', items: [{ name: 'Work', url: '', fd: 'abcd1234' }, bm('A', 'https://a.example.com')] }, f_abcd1234: { items: [bm('B', 'https://b.example.com', 'bb'), bm('C', 'https://c.example.com')] } });
  await expect(page.locator('#tiles .tile-folder')).toHaveCount(1);
}

test.describe('folders', () => {
  test('a bookmark dropped on the middle of another makes a folder, which syncs and is there in the first frame', async ({ newtab }) => {
    await seed(newtab, { set0: three });
    await expect(newtab.locator('#tiles .tile')).toHaveCount(3);
    await newtab.locator('#tiles .tile').nth(2).dragTo(newtab.locator('#tiles .tile-icon').nth(1));
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A', 'Folder']);
    await expect(newtab.locator('#tiles .tile-folder .fold i')).toHaveCount(2);
    await newtab.waitForTimeout(400);
    const all = await sync(newtab), key = folderOf(all);
    expect(key).toMatch(/^f_[a-z0-9]{8}$/);
    expect((all[key] as { items: { name: string }[] }).items.map((b) => b.name)).toEqual(['B', 'C']);
    expect((all.set0 as { items: { fd?: string }[] }).items[1].fd).toBe(key.slice(2));
    // The next tab draws the folder from this computer's copy, before sync storage is read.
    await newtab.reload();
    await expect(newtab.locator('#tiles .tile-folder .fold i')).toHaveCount(2);
  });

  test('a press opens the card: rename, add a bookmark, and Open all', async ({ context, newtab }) => {
    await withFolder(newtab);
    await newtab.locator('#tiles .tile-folder').click();
    const card = newtab.locator('#folder');
    await expect(card).toBeVisible();
    await expect(card.locator('.tile-name')).toHaveText(['B', 'C']);
    await newtab.fill('#foldName', 'Daily');
    await expect(newtab.locator('#tiles .tile-folder .tile-name')).toHaveText('Daily');
    await newtab.click('#foldAdd');
    await newtab.fill('#bmUrl', 'd.example.com');
    await newtab.click('#bmSave');
    await expect(card.locator('.tile-name')).toHaveText(['B', 'C', 'Example']);
    await newtab.waitForTimeout(400);
    const all = await sync(newtab);
    expect((all.f_abcd1234 as { items: unknown[] }).items).toHaveLength(3);
    expect((all.set0 as { items: { name: string }[] }).items[0].name).toBe('Daily');
    const before = context.pages().length;
    await newtab.click('#foldOpen');
    await expect.poll(() => context.pages().length).toBe(before + 3);
    await expect(card).toBeHidden();
  });

  test('drag a bookmark out of the card; the last one out removes the folder', async ({ newtab }) => {
    await withFolder(newtab);
    await newtab.locator('#tiles .tile-folder').click();
    await newtab.locator('#foldList .tile').first().dragTo(newtab.locator('#stage'), { targetPosition: { x: 20, y: 20 } });
    await expect(newtab.locator('#foldList .tile-name')).toHaveText(['C']);
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['Work', 'A', 'B']);
    await newtab.locator('#foldList .tile').first().dragTo(newtab.locator('#stage'), { targetPosition: { x: 20, y: 20 } });
    await expect(newtab.locator('#folder')).toBeHidden();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A', 'B', 'C']);
    await newtab.waitForTimeout(400);
    expect(folderOf(await sync(newtab))).toBeUndefined();
  });

  test('Ungroup puts the bookmarks back where the folder was', async ({ newtab }) => {
    await withFolder(newtab);
    await newtab.locator('#tiles .tile-folder').click();
    await newtab.click('#foldUngroup');
    await expect(newtab.locator('#folder')).toBeHidden();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['B', 'C', 'A']);
  });

  test('number keys open a folder, its bookmarks keep their shortcuts, and the bar suggests them', async ({ newtab }) => {
    await withFolder(newtab);
    await newtab.locator('body').click({ position: { x: 5, y: 5 } });
    await newtab.keyboard.press('1');
    await expect(newtab.locator('#folder')).toBeVisible();
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#folder')).toBeHidden();
    await newtab.fill('#q', 'c.exam');
    await expect(newtab.locator('#sugg .sugg-n')).toHaveText(['C']);
    await newtab.fill('#q', 'bb');
    await newtab.press('#q', 'Enter');
    await expect(newtab).toHaveURL('https://b.example.com/');
  });

  test('a folder goes to the dock, and never into another folder', async ({ newtab }) => {
    await seed(newtab, { settings: { dock: true }, dock: { name: 'Dock', items: [bm('D', 'https://d.example.com')] } });
    await withFolder(newtab);
    // Dropped on the middle of a tile, a folder only moves: folders do not nest.
    await newtab.locator('#tiles .tile-folder').dragTo(newtab.locator('#dockList .tile-icon').first());
    await expect(newtab.locator('#dockList .tile-name')).toHaveText(['Work', 'D']);
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A']);
    await newtab.locator('#dockList .tile-folder').click();
    await expect(newtab.locator('#foldList .tile-name')).toHaveText(['B', 'C']);
  });

  test('Move to in the form takes a bookmark out of its folder', async ({ newtab }) => {
    await withFolder(newtab);
    await newtab.locator('#tiles .tile-folder').click();
    await newtab.locator('#foldList .tile-wrap').first().hover();
    await newtab.locator('#foldList .tile-edit').first().click();
    await newtab.selectOption('#bmPage', { label: 'Out of the folder' });
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['Work', 'A', 'B']);
    await expect(newtab.locator('#foldList .tile-name')).toHaveText(['C']);
  });

  test('the backup carries folders', async ({ newtab }) => {
    await withFolder(newtab);
    await newtab.click('#gear');
    await go(newtab, 'more');
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
    const file = await download.path();
    await newtab.evaluate(() => chrome.storage.sync.clear());
    await newtab.reload();
    await newtab.click('#gear');
    await go(newtab, 'more');
    await newtab.setInputFiles('#backupInput', file);
    await newtab.keyboard.press('Escape');
    await newtab.locator('#tiles .tile-folder').click();
    await expect(newtab.locator('#foldList .tile-name')).toHaveText(['B', 'C']);
  });
});

test('removing a bookmark offers Undo, which puts it back in its place', async ({ newtab }) => {
  await seed(newtab, { set0: three });
  await newtab.locator('#tiles .tile-wrap').nth(1).hover();
  await newtab.locator('#tiles .tile-edit').nth(1).click();
  await newtab.click('#bmRemove');
  await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A', 'C']);
  await expect(newtab.locator('.toast.undo')).toContainText('Removed B.');
  await newtab.locator('.toast.undo button').click();
  await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A', 'B', 'C']);
  await expect(newtab.locator('.toast.undo')).toHaveCount(0);
  await newtab.waitForTimeout(400);
  expect(((await sync(newtab)).set0 as { items: unknown[] }).items).toHaveLength(3);
});

test('Undo brings back a folder when its last bookmark was removed', async ({ newtab }) => {
  await seed(newtab, { set0: { name: 'Home', items: [{ name: 'Solo', url: '', fd: 'zzzz1111' }] }, f_zzzz1111: { items: [bm('Z', 'https://z.example.com')] } });
  await newtab.locator('#tiles .tile-folder').click();
  await newtab.locator('#foldList .tile-wrap').first().hover();
  await newtab.locator('#foldList .tile-edit').first().click();
  await newtab.click('#bmRemove');
  await expect(newtab.locator('#tiles .tile')).toHaveCount(0);
  await newtab.locator('.toast.undo button').click();
  await expect(newtab.locator('#tiles .tile-folder .tile-name')).toHaveText('Solo');
  await newtab.waitForTimeout(400);
  expect(((await sync(newtab)).f_zzzz1111 as { items: unknown[] }).items).toHaveLength(1);
});

test('Cover hides bookmarks and widgets until pressed again, is kept on this computer only, and is there in the first frame', async ({ newtab }) => {
  await seed(newtab, { set0: three });
  await expect(newtab.locator('#tiles .tile')).toHaveCount(3);
  await newtab.click('#coverBtn');
  await expect(newtab.locator('#stage')).toHaveAttribute('data-cover', '');
  await expect(newtab.locator('#coverBtn')).toHaveAttribute('aria-pressed', 'true');
  expect(await newtab.locator('.tile-name').first().evaluate((el) => getComputedStyle(el).color)).toBe('rgba(0, 0, 0, 0)');
  // The bar still works while covered.
  await expect(newtab.locator('#q')).toBeVisible();
  // boot.js sets it before the first frame, so the names never flash.
  await newtab.reload();
  expect(await newtab.evaluate(() => document.getElementById('stage')!.hasAttribute('data-cover'))).toBe(true);
  expect(JSON.stringify(await sync(newtab))).not.toMatch(/cover/i);
  await newtab.click('#coverBtn');
  await expect(newtab.locator('#stage')).not.toHaveAttribute('data-cover', '');
  await newtab.reload();
  await expect(newtab.locator('#coverBtn')).toHaveAttribute('aria-pressed', 'false');
});
