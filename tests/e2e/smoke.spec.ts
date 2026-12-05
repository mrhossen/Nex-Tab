import { expect, test } from './fixtures';

test('replaces the new tab page', async ({ context, extId }) => {
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('chrome://newtab/');
  await expect(page).toHaveURL(`chrome-extension://${extId}/newtab.html`);
  await expect(page).toHaveTitle('New Tab');
  await expect(page.locator('#q')).toBeVisible();
  // A fresh profile gets the first-run card in place of the empty bookmarks line.
  await expect(page.getByRole('heading', { name: 'Welcome to Nex Tab' })).toBeVisible();
  await expect(page.locator('#bmEmpty')).toBeHidden();
  expect(errors).toEqual([]);
});
