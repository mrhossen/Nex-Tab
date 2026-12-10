import { expect, seed, test } from './fixtures';

// 0.21.0: answers and commands in the bar, the shortcut sheet and the right-click menu.
test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\//, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub</title>ok' }));
});
const bm = (name: string, url: string) => ({ name, url });
const two = { name: 'Home', items: [bm('A', 'https://a.example.com'), bm('B', 'https://b.example.com')] };

test.describe('bar tools', () => {
  test('= and a sum shows the answer, and Enter copies it into the bar', async ({ newtab }) => {
    await newtab.evaluate(() => {
      navigator.clipboard.writeText = async (t: string) => void ((window as unknown as { clip: string }).clip = t);
    });
    await newtab.fill('#q', '= 18% of 240');
    await expect(newtab.locator('#sugg .sugg-tool .sugg-n')).toHaveText('43.2');
    await newtab.press('#q', 'Enter');
    await expect(newtab.locator('#q')).toHaveValue('= 43.2');
    await expect(newtab.locator('#result')).toHaveText('Copied.');
    expect(await newtab.evaluate(() => (window as unknown as { clip: string }).clip)).toBe('43.2');
  });

  test('a sum or unit change without = shows the answer, and Enter still searches', async ({ newtab }) => {
    await newtab.fill('#q', '5 kg in lb');
    await expect(newtab.locator('#sugg .sugg-tool .sugg-n')).toHaveText('11.0231 lb');
    await newtab.fill('#q', '12*3');
    await expect(newtab.locator('#sugg .sugg-tool .sugg-n')).toHaveText('36');
    await expect(newtab.locator('#sugg [aria-selected="true"]')).toHaveCount(0);
    await newtab.fill('#q', '2026');
    await expect(newtab.locator('#sugg .sugg-tool')).toHaveCount(0);
  });

  test('> and a word runs a command; a word with no command does nothing', async ({ newtab }) => {
    await seed(newtab, { set0: two });
    await newtab.fill('#q', '> da');
    await expect(newtab.locator('#sugg .sugg-n').first()).toHaveText('dark');
    await newtab.press('#q', 'Enter');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    await expect(newtab.locator('#q')).toHaveValue('');
    await newtab.fill('#q', '>cover');
    await newtab.press('#q', 'Enter');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-cover', '');
    await newtab.fill('#q', '> dock');
    await newtab.press('#q', 'Enter');
    await expect(newtab.locator('#dockZone')).toBeVisible();
    await newtab.fill('#q', '> zzz');
    await expect(newtab.locator('#sugg')).toBeHidden();
    await newtab.press('#q', 'Enter');
    await expect(newtab).toHaveURL(/newtab\.html/);
  });

  test('> page goes to another page by name', async ({ newtab }) => {
    await seed(newtab, { pages: [{ n: 0 }, { n: 1 }], set0: two, set1: { name: 'Work', items: [bm('W', 'https://w.example.com')] } });
    await expect(newtab.locator('#pageRail')).toBeVisible();
    await newtab.fill('#q', '> page wo');
    await newtab.press('#q', 'Enter');
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['W']);
  });
});

test('? opens the shortcut sheet and Esc closes it', async ({ newtab }) => {
  await newtab.locator('body').click({ position: { x: 5, y: 5 } });
  await newtab.keyboard.press('?');
  await expect(newtab.locator('#keys')).toBeVisible();
  await expect(newtab.locator('#keys dt').first()).toHaveText('/');
  await newtab.keyboard.press('Escape');
  await expect(newtab.locator('#keys')).toBeHidden();
  // In the bar, ? is just a letter.
  await newtab.fill('#q', 'what?');
  await expect(newtab.locator('#keys')).toBeHidden();
});

test.describe('right-click menu', () => {
  test('on a bookmark: Remove with Undo, Edit and the keyboard', async ({ newtab }) => {
    await seed(newtab, { set0: two });
    await newtab.locator('#tiles .tile').nth(1).click({ button: 'right' });
    const menu = newtab.locator('#cmenu');
    await expect(menu).toBeVisible();
    await expect(menu.locator('button')).toHaveText(['Open in a new tab', 'Edit', 'Copy address', 'Remove']);
    await expect(menu.locator('button').first()).toBeFocused();
    await newtab.keyboard.press('ArrowUp');
    await expect(menu.locator('button').last()).toBeFocused();
    await newtab.keyboard.press('Enter');
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A']);
    await newtab.locator('.toast.undo button').click();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['A', 'B']);
    await newtab.locator('#tiles .tile').first().click({ button: 'right' });
    await newtab.locator('#cmenu button', { hasText: 'Edit' }).click();
    await expect(newtab.locator('#editor')).toBeVisible();
    await expect(newtab.locator('#bmName')).toHaveValue('A');
  });

  test('Escape closes it, and it opens in new tabs', async ({ context, newtab }) => {
    await seed(newtab, { set0: two });
    await newtab.locator('#tiles .tile').first().click({ button: 'right' });
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#cmenu')).toBeHidden();
    // A press anywhere else closes it too, and a second right-click opens it again and keeps it open.
    await newtab.locator('#tiles .tile').first().click({ button: 'right' });
    await expect(newtab.locator('#cmenu')).toBeVisible();
    await newtab.locator('body').click({ position: { x: 5, y: 5 } });
    await expect(newtab.locator('#cmenu')).toBeHidden();
    const before = context.pages().length;
    await newtab.locator('#tiles .tile').first().click({ button: 'right' });
    await newtab.locator('#cmenu button', { hasText: 'Open in a new tab' }).click();
    await expect.poll(() => context.pages().length).toBe(before + 1);
  });

  test('on a folder, and on a bookmark inside an open folder', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [{ name: 'Work', url: '', fd: 'abcd1234' }] }, f_abcd1234: { items: [bm('B', 'https://b.example.com'), bm('C', 'https://c.example.com')] } });
    await newtab.locator('#tiles .tile-folder').click({ button: 'right' });
    await expect(newtab.locator('#cmenu button')).toHaveText(['Open', 'Open all in new tabs', 'Ungroup']);
    await newtab.locator('#cmenu button', { hasText: 'Open' }).first().click();
    await expect(newtab.locator('#folder')).toBeVisible();
    await newtab.locator('#foldList .tile').first().click({ button: 'right' });
    await expect(newtab.locator('#cmenu')).toBeVisible();
    await newtab.locator('#cmenu button', { hasText: 'Remove' }).click();
    await expect(newtab.locator('#foldList .tile-name')).toHaveText(['C']);
    await newtab.locator('#foldDone').click();
    await newtab.locator('#tiles .tile-folder').click({ button: 'right' });
    await newtab.locator('#cmenu button', { hasText: 'Ungroup' }).click();
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['C']);
  });
});
