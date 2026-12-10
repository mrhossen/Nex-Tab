import { expect, go, seed, test } from './fixtures';

// 0.22.0: ready-made looks, and the Privacy screen with Offline and This computer only.
test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\//, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub</title>ok' }));
});
const synced = (page: import('@playwright/test').Page, area: 'sync' | 'local', key: string) =>
  page.evaluate(([a, k]) => chrome.storage[a as 'sync' | 'local'].get(k).then((r) => r[k] ?? null), [area, key] as const);

/** Opens the Privacy screen and waits for its code, which loads when it first opens. */
async function privacy(page: import('@playwright/test').Page): Promise<void> {
  if (!(await page.locator('#panel.open').count())) await page.click('#gear');
  await go(page, 'privacy');
  await expect(page.locator('#permList li')).not.toHaveCount(0);
}

test.describe('ready-made looks', () => {
  test('one press sets the whole look, and Undo puts it back', async ({ newtab }) => {
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await expect(newtab.locator('#looks .look')).toHaveCount(10);
    await newtab.click('#look-night');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    await expect(newtab.locator('#look-night')).toHaveAttribute('aria-pressed', 'true');
    await expect(newtab.locator('#looksNote')).toContainText('Night sky is on.');
    await expect.poll(async () => ((await synced(newtab, 'sync', 'settings')) as { bg?: string } | null)?.bg).toBe('stars');
    await newtab.click('#looksNote button');
    await expect(newtab.locator('#look-night')).toHaveAttribute('aria-pressed', 'false');
    await expect(newtab.locator('#stage')).not.toHaveAttribute('data-scheme', 'dark');
  });

  test('> looks opens the looks', async ({ newtab }) => {
    await newtab.fill('#q', '> looks');
    await newtab.press('#q', 'Enter');
    await expect(newtab.locator('#looks')).toBeVisible();
  });
});

test.describe('privacy', () => {
  test('the screen lists what goes online and the permissions', async ({ newtab }) => {
    await newtab.click('#gear');
    await expect(newtab.locator('#sum-privacy')).toHaveText('Online when used · Chrome sync');
    await go(newtab, 'privacy');
    await expect(newtab.locator('#netList li')).toHaveCount(4);
    await expect(newtab.locator('#netList li').first()).toContainText('Off');
    await expect(newtab.locator('#permList li')).toHaveCount(3);
    await expect(newtab.locator('#permList button')).toHaveCount(0);
    await expect(newtab.locator('#syncClearBox')).toBeHidden();
  });

  test('Offline stops the photo browser from going online', async ({ newtab, context }) => {
    let asked = 0;
    await context.route(/wikimedia\.org/, (route) => (asked++, route.abort()));
    await privacy(newtab);
    await newtab.locator('#offline').check({ force: true });
    expect(await newtab.evaluate(() => localStorage.getItem('nx-offline'))).toBe('1');
    await expect(newtab.locator('#netList li').nth(2)).toContainText('Offline is on');
    await go(newtab, 'home');
    await expect(newtab.locator('#sum-privacy')).toHaveText('Offline · Chrome sync');
    await go(newtab, 'bg');
    await newtab.locator('[data-browse]').first().click();
    await newtab.click('#pbYes');
    await expect(newtab.getByText('Offline is on, so nothing goes online.')).toBeVisible();
    expect(asked).toBe(0);
  });

  test('This computer only moves everything out of sync and back', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [{ name: 'A', url: 'https://a.example.com' }] } });
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A']);
    await privacy(newtab);
    await newtab.locator('#localOnly').check({ force: true });
    await expect(newtab.locator('#localNote')).toContainText('Moved to this computer');
    expect(await newtab.evaluate(() => localStorage.getItem('nx-local'))).toBe('1');
    expect(await synced(newtab, 'local', 'set0')).toMatchObject({ name: 'Home' });
    // A change now goes to this computer only.
    await newtab.fill('#q', '> dark');
    await newtab.press('#q', 'Enter');
    await expect.poll(async () => ((await synced(newtab, 'local', 'settings')) as { scheme?: string } | null)?.scheme).toBe('dark');
    expect(((await synced(newtab, 'sync', 'settings')) as { scheme?: string } | null)?.scheme).not.toBe('dark');
    // The copy left in sync can be removed, with a second press.
    await privacy(newtab);
    await expect(newtab.locator('#syncClearBox')).toBeVisible();
    await newtab.click('#syncClear');
    await expect(newtab.locator('#syncClear')).toHaveText('Press again');
    await newtab.click('#syncClear');
    await expect(newtab.locator('#syncClearBox')).toBeHidden();
    expect(await newtab.evaluate(() => chrome.storage.sync.get(null))).toEqual({});
    // A reload reads this computer's copy.
    await newtab.reload();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A']);
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    // And back to sync.
    await privacy(newtab);
    await expect(newtab.locator('#localOnly')).toBeChecked();
    await newtab.locator('#localOnly').uncheck({ force: true });
    await expect(newtab.locator('#localNote')).toContainText('Back in Chrome sync');
    expect(await newtab.evaluate(() => localStorage.getItem('nx-local'))).toBeNull();
    expect(await synced(newtab, 'sync', 'set0')).toMatchObject({ name: 'Home' });
    expect(await synced(newtab, 'local', 'set0')).toBeNull();
  });
});
