import { expect, seed, test } from './fixtures';

// Keep every test offline: any web address the page opens gets a tiny local reply.
test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\//, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub</title>ok' }));
});

const bm = (name: string, url: string, key?: string) => ({ name, url, ...(key ? { key } : {}) });

test.describe('search bar', () => {
  test('opens an address in the same tab', async ({ newtab }) => {
    await newtab.fill('#q', 'example.com/page');
    await newtab.press('#q', 'Enter');
    await expect(newtab).toHaveURL('https://example.com/page');
  });

  test('sends other text to the default search engine', async ({ newtab }) => {
    await newtab.fill('#q', 'best pizza near me');
    await newtab.press('#q', 'Enter');
    await expect(newtab).toHaveURL(/[?&]q=best(\+|%20)pizza(\+|%20)near(\+|%20)me/);
  });

  test('shows a globe for addresses and clears with Esc', async ({ newtab }) => {
    await newtab.fill('#q', 'github.com');
    await expect(newtab.locator('#icon-globe')).toBeVisible();
    await newtab.press('#q', 'Escape');
    await expect(newtab.locator('#q')).toHaveValue('');
    await expect(newtab.locator('#icon-search')).toBeVisible();
  });

  test('/ moves the cursor to the bar', async ({ newtab }) => {
    await newtab.locator('body').click({ position: { x: 5, y: 5 } });
    await newtab.keyboard.press('/');
    await expect(newtab.locator('#q')).toBeFocused();
  });

  test('can be turned off', async ({ newtab }) => {
    await seed(newtab, { settings: { search: false } });
    await expect(newtab.locator('#bar')).toBeHidden();
    await newtab.reload();
    await expect(newtab.locator('#bar')).toBeHidden();
  });
});

test.describe('bookmarks', () => {
  test('add with the + button, keep after a reload, and sync', async ({ newtab }) => {
    await newtab.click('#addBtn');
    await newtab.fill('#bmUrl', 'github.com');
    await newtab.click('#bmSave');
    const tile = newtab.locator('#tiles .tile');
    await expect(tile).toHaveCount(1);
    await expect(tile).toHaveAttribute('href', 'https://github.com');
    await expect(newtab.locator('.tile-name')).toHaveText('Github');
    await newtab.waitForTimeout(400);
    const stored = await newtab.evaluate(() => chrome.storage.sync.get('set0'));
    expect((stored.set0 as { items: { url: string }[] }).items[0].url).toBe('https://github.com');
    await newtab.reload();
    await expect(newtab.locator('#tiles .tile')).toHaveCount(1);
  });

  test('rejects an address that is not a web address', async ({ newtab }) => {
    await newtab.click('#addBtn');
    await newtab.fill('#bmUrl', 'not an address');
    await newtab.click('#bmSave');
    await expect(newtab.locator('#bmError')).toHaveText(/web address/);
  });

  test('a sticky letter shows when Chrome has no icon', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('Nowhere', 'https://never-visited.example')] } });
    await expect(newtab.locator('.tile-icon')).not.toHaveClass(/has-fav/);
    await expect(newtab.locator('.tile-letter')).toHaveText('N');
  });

  test('number keys open a bookmark', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('A', 'https://a.example.com'), bm('B', 'https://b.example.com')] } });
    await expect(newtab.locator('#tiles .tile')).toHaveCount(2);
    await newtab.locator('body').click({ position: { x: 5, y: 5 } });
    await newtab.keyboard.press('2');
    await expect(newtab).toHaveURL('https://b.example.com/');
  });

  test('Alt and an arrow key reorder', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('A', 'https://a.example.com'), bm('B', 'https://b.example.com')] } });
    await newtab.locator('#tiles .tile').first().focus();
    await newtab.keyboard.press('Alt+ArrowRight');
    await expect(newtab.locator('.tile-name')).toHaveText(['B', 'A']);
  });

  test('paste a link to add it', async ({ newtab }) => {
    await newtab.locator('body').click({ position: { x: 5, y: 5 } });
    await newtab.evaluate(() => {
      const dt = new DataTransfer();
      dt.setData('text', 'https://news.ycombinator.com');
      document.body.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
    });
    await expect(newtab.locator('#editor')).toBeVisible();
    await expect(newtab.locator('#bmUrl')).toHaveValue('news.ycombinator.com');
  });

  test('site shortcuts search a site from the bar', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('GitHub', 'https://github.com', 'gh'), bm('Blog', 'https://blog.example.com', 'b')] } });
    await expect(newtab.locator('#tiles .tile')).toHaveCount(2);
    await newtab.fill('#q', 'gh react');
    await expect(newtab.locator('#result')).toContainText('Search GitHub for “react”');
    await newtab.press('#q', 'Enter');
    await expect(newtab).toHaveURL('https://github.com/search?q=react');
  });

  test('a site outside the table is searched through the default engine', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('Blog', 'https://blog.example.com', 'b')] } });
    await expect(newtab.locator('#tiles .tile')).toHaveCount(1);
    await newtab.fill('#q', 'b hello');
    await newtab.press('#q', 'Enter');
    await expect(newtab).toHaveURL(/q=site(%3A|:)blog\.example\.com/);
  });

  test('bookmark sets switch with the arrow keys', async ({ newtab }) => {
    await seed(newtab, {
      settings: { sets: '2' },
      set0: { name: 'Home', items: [bm('A', 'https://a.example.com')] },
      set1: { name: 'Work', items: [bm('W', 'https://w.example.com')] },
    });
    await expect(newtab.locator('.set-tab')).toHaveText(['Home', 'Work']);
    await newtab.locator('body').click({ position: { x: 5, y: 5 } });
    await newtab.keyboard.press('ArrowRight');
    await expect(newtab.locator('.tile-name')).toHaveText(['W']);
  });
});

test.describe('settings', () => {
  test('Glass applies at once and is there in the first frame after a reload', async ({ newtab }) => {
    await newtab.click('#gear');
    await expect(newtab.locator('#panel')).toHaveClass(/open/);
    await newtab.click('label[for="set-theme-glass"]');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#panel')).not.toHaveClass(/open/);
    // The first-paint script sets the theme before the page's own code runs.
    await newtab.addInitScript(() => {
      document.addEventListener('readystatechange', () => {
        if (document.readyState === 'interactive') (window as unknown as { firstTheme: string }).firstTheme = document.getElementById('stage')!.dataset.theme!;
      });
    });
    await newtab.reload();
    expect(await newtab.evaluate(() => (window as unknown as { firstTheme: string }).firstTheme)).toBe('glass');
  });

  test('a change in one tab shows in another', async ({ context, extId, newtab }) => {
    const other = await context.newPage();
    await other.goto(`chrome-extension://${extId}/newtab.html`);
    await newtab.click('#gear');
    await newtab.click('label[for="set-scheme-dark"]');
    await expect(other.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
  });

  test('a look code moves the look to another browser', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.click('label[for="set-theme-glass"]');
    await newtab.click('label[for="bg-aurora"]');
    await newtab.click('#tab-more');
    const code = await newtab.inputValue('#lookCode');
    expect(code).toMatch(/^NX1-[0-9A-Z]{14}$/);
    await newtab.click('#reset');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'minimal');
    await newtab.fill('#lookIn', code);
    await newtab.click('#lookApply');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'aurora');
    await newtab.fill('#lookIn', 'NX1-NOTACODE00000');
    await newtab.click('#lookApply');
    await expect(newtab.locator('#lookNote')).toContainText('not a Nex Tab look code');
  });

  test('a scene turns the text light and hides the color choices', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.click('label[for="set-scheme-light"]');
    await newtab.click('label[for="set-theme-glass"]');
    await expect(newtab.locator('#swatches')).toBeVisible();
    await newtab.click('label[for="bg-nebula"]');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'nebula');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-scene', '');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    await expect(newtab.locator('#swatches')).toBeHidden();
    await newtab.click('label[for="bg-glow"]');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'light');
    await expect(newtab.locator('#wall')).not.toHaveAttribute('data-scene', '');
  });

  test('with the bar and bookmarks off the page still links to settings', async ({ newtab }) => {
    await seed(newtab, { settings: { search: false, bookmarks: false } });
    await expect(newtab.locator('#empty')).toBeVisible();
    await newtab.click('#emptyOpen');
    await expect(newtab.locator('#panel')).toHaveClass(/open/);
    await expect(newtab.locator('#tab-page')).toHaveAttribute('aria-selected', 'true');
    await expect(newtab.locator('label[for="search"]')).toBeVisible();
  });
});

test.describe('widgets', () => {
  test('a sticky note keeps its text after a reload', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.click('#tab-widgets');
    await newtab.getByRole('button', { name: 'Sticky note' }).click();
    await newtab.locator('.w-note').fill('hello from a note');
    await newtab.waitForTimeout(1500);
    await newtab.reload();
    await expect(newtab.locator('.w-note')).toHaveValue('hello from a note');
  });

  test('no more than 3 on the page, and remove offers Undo', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.click('#tab-widgets');
    for (const name of ['To-do list', 'Year progress', 'Countdown']) {
      await newtab.getByRole('button', { name, exact: true }).click();
      await newtab.click('#gear');
    }
    await expect(newtab.locator('.widget')).toHaveCount(3);
    await expect(newtab.getByRole('button', { name: 'Sticky note' })).toBeDisabled();
    await newtab.keyboard.press('Escape');
    await newtab.getByRole('button', { name: 'Remove Year progress' }).click();
    await expect(newtab.locator('.widget')).toHaveCount(2);
    await newtab.getByRole('button', { name: 'Undo' }).click();
    await expect(newtab.locator('.widget')).toHaveCount(3);
  });

  test('arrow keys move a card', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.click('#tab-widgets');
    await newtab.getByRole('button', { name: 'Year progress' }).click();
    const card = newtab.locator('.widget');
    const before = await card.boundingBox();
    await newtab.locator('.w-head').focus();
    await newtab.keyboard.press('Shift+ArrowRight');
    await newtab.keyboard.press('Shift+ArrowDown');
    const after = await card.boundingBox();
    expect(after!.x).toBeGreaterThan(before!.x);
    expect(after!.y).toBeGreaterThan(before!.y);
  });
});

test.describe('focus', () => {
  test('the experimental setting reloads once and puts the cursor in the bar', async ({ newtab, extId }) => {
    await seed(newtab, { settings: { focusBar: true } });
    await newtab.waitForTimeout(200);
    await newtab.goto(`chrome-extension://${extId}/newtab.html`);
    await expect(newtab).toHaveURL(`chrome-extension://${extId}/newtab.html?f=1`);
    await expect(newtab.locator('#q')).toBeFocused();
  });

  test('is off by default, so the page never reloads itself', async ({ newtab, extId }) => {
    await newtab.waitForTimeout(300);
    await expect(newtab).toHaveURL(`chrome-extension://${extId}/newtab.html`);
  });
});

test.describe('photo', () => {
  test('a photo is shrunk, kept on this device and painted from its color first', async ({ newtab }) => {
    await seed(newtab, { settings: { theme: 'glass' } });
    await newtab.click('#gear');
    await newtab.click('label[for="bg-photo"]');
    await newtab.setInputFiles('#photoInput', 'public/icons/icon128.png');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
    await expect.poll(() => newtab.evaluate(() => document.getElementById('stage')!.style.getPropertyValue('--photo'))).toMatch(/^url\("blob:/);
    expect(await newtab.evaluate(() => JSON.parse(localStorage.getItem('nx-photo')!).avg)).toMatch(/^#[0-9a-f]{6}$/);
    await newtab.reload();
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
    await expect.poll(() => newtab.evaluate(() => document.getElementById('stage')!.style.getPropertyValue('--photo'))).toMatch(/^url\("blob:/);
  });

  test('another device without the photo falls back to a built-in style', async ({ newtab }) => {
    await seed(newtab, { settings: { theme: 'glass', bg: 'photo' } });
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'glow');
  });
});

test('a backup file exports and imports settings, bookmarks and widgets', async ({ newtab }) => {
  await seed(newtab, {
    settings: { theme: 'glass', bmShape: 'pill' },
    set0: { name: 'Home', items: [bm('A', 'https://a.example.com')] },
    wl: ['y1'],
    w_y1: { id: 'y1', type: 'year', fx: 1, fy: 1, w: 240, h: 130, d: {} },
  });
  await expect(newtab.locator('.widget')).toHaveCount(1);
  await newtab.click('#gear');
  await newtab.click('#tab-more');
  const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
  const file = await download.path();
  await newtab.click('#reset');
  await newtab.evaluate(() => chrome.storage.sync.clear());
  await newtab.reload();
  await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'minimal');
  await newtab.click('#gear');
  await newtab.setInputFiles('#backupInput', file);
  await expect(newtab.locator('#backupNote')).toHaveText('Imported your settings, bookmarks and widgets.');
  await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
  await expect(newtab.locator('.tile-name')).toHaveText(['A']);
  await expect(newtab.locator('.widget')).toHaveCount(1);
});

test('the welcome message greets by name and can be turned off', async ({ newtab }) => {
  await expect(newtab.locator('#greet')).toHaveText(/^Good (morning|afternoon|evening)$/);
  await newtab.click('#gear');
  await newtab.click('#tab-page');
  await newtab.fill('#greetName', 'Rahat');
  await expect(newtab.locator('#greet')).toHaveText(/^Good (morning|afternoon|evening), Rahat$/);
  await newtab.waitForTimeout(400);
  await newtab.reload();
  await expect(newtab.locator('#greet')).toHaveText(/, Rahat$/);
  await newtab.click('#gear');
  await newtab.click('label[for="greetOn"]');
  await expect(newtab.locator('#greet')).toBeHidden();
});

test('the welcome message size slider makes the text larger or smaller', async ({ newtab }) => {
  const size = () => newtab.locator('#greet').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const normal = await size();
  await newtab.click('#gear');
  await newtab.click('#tab-page');
  await newtab.locator('#greetSize').fill('150');
  await expect(newtab.locator('#greetSizeOut')).toHaveText('150%');
  expect(await size()).toBeCloseTo(normal * 1.5, 0);
  await newtab.locator('#greetSize').fill('60');
  expect(await size()).toBeCloseTo(normal * 0.6, 0);
  await newtab.waitForTimeout(400);
  await newtab.reload();
  expect(await size()).toBeCloseTo(normal * 0.6, 0);
});

test('the welcome message goes up to 200% and can use another font', async ({ newtab }) => {
  const size = () => newtab.locator('#greet').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const font = () => newtab.locator('#greet').evaluate((e) => getComputedStyle(e).fontFamily);
  const normal = await size();
  await newtab.click('#gear');
  await newtab.click('#tab-page');
  await newtab.locator('#greetSize').fill('200');
  await expect(newtab.locator('#greetSizeOut')).toHaveText('200%');
  expect(await size()).toBeCloseTo(normal * 2, 0);
  await newtab.click('label[for="set-greetFont-serif"]');
  await expect(newtab.locator('#stage')).toHaveAttribute('data-greet-font', 'serif');
  expect(await font()).toContain('Georgia');
  // A font that ships with Nex Tab loads from the extension itself.
  await newtab.click('label[for="set-greetFont-fraunces"]');
  expect(await font()).toContain('nx-fraunces');
  await newtab.waitForFunction(() => document.fonts.check('600 30px "nx-fraunces"'));
  await newtab.click('label[for="set-greetFont-serif"]');
  await newtab.waitForTimeout(400);
  await newtab.reload();
  await expect(newtab.locator('#stage')).toHaveAttribute('data-greet-font', 'serif');
  await newtab.click('#gear');
  await newtab.click('label[for="set-greetFont-system"]');
  await expect(newtab.locator('#stage')).not.toHaveAttribute('data-greet-font', /./);
});

test('page size makes the middle bigger and Auto grows it on a big screen', async ({ newtab }) => {
  const width = () => newtab.locator('#q').evaluate((e) => e.closest('.bar')!.getBoundingClientRect().width);
  await newtab.setViewportSize({ width: 1280, height: 800 });
  const normal = await width();
  expect(normal).toBeCloseTo(640, 0);
  await newtab.setViewportSize({ width: 1920, height: 960 });
  expect(await width()).toBeCloseTo(640 * 1.3, 0);
  await newtab.click('#gear');
  await newtab.click('#tab-page');
  await newtab.click('label[for="set-pageSize-normal"]');
  expect(await width()).toBeCloseTo(640, 0);
  await newtab.click('label[for="set-pageSize-xwide"]');
  expect(await width()).toBeCloseTo(960, 0);
  // On a narrow window the bigger column still fits.
  await newtab.setViewportSize({ width: 700, height: 800 });
  expect(await width()).toBeLessThanOrEqual(700 - 32 + 1);
});

test('settings tabs switch with the keyboard and the last one is remembered', async ({ newtab }) => {
  await newtab.click('#gear');
  await expect(newtab.getByRole('tab')).toHaveCount(5);
  await newtab.click('#tab-look');
  await newtab.locator('#tab-look').press('ArrowRight');
  await expect(newtab.locator('#tab-page')).toBeFocused();
  await expect(newtab.locator('#pane-page')).toBeVisible();
  await expect(newtab.locator('#pane-look')).toBeHidden();
  await newtab.keyboard.press('End');
  await expect(newtab.locator('#tab-more')).toHaveAttribute('aria-selected', 'true');
  await newtab.keyboard.press('ArrowRight');
  await expect(newtab.locator('#tab-look')).toHaveAttribute('aria-selected', 'true');
  await newtab.click('#tab-bookmarks');
  await newtab.reload();
  await newtab.click('#gear');
  await expect(newtab.locator('#pane-bookmarks')).toBeVisible();
});

test('bookmarks can be extra large and set to 4, 5 or 6 columns', async ({ newtab }) => {
  const items = ['A', 'B', 'C', 'D', 'E', 'F'].map((n) => bm(n, `https://${n.toLowerCase()}.example.com`));
  await seed(newtab, { set0: { name: 'Home', items } });
  await newtab.click('#gear');
  await newtab.click('#tab-bookmarks');
  await newtab.click('label[for="set-bmSize-xl"]');
  await expect(newtab.locator('.tile-icon').first()).toHaveCSS('width', '84px');
  const rowCount = () => newtab.locator('.tile-icon').evaluateAll((els) => new Set(els.map((e) => Math.round(e.getBoundingClientRect().top))).size);
  expect(await rowCount()).toBe(1);
  await newtab.click('label[for="set-bmCols-4"]');
  await expect(newtab.locator('#tiles')).toHaveAttribute('data-cols', '4');
  expect(await rowCount()).toBe(2);
  await newtab.click('label[for="set-bmShape-pill"]');
  await expect(newtab.locator('#bmColsBox')).toBeHidden();
});

test('a bookmark can have its own uploaded icon, kept on this device', async ({ newtab }) => {
  await seed(newtab, { set0: { name: 'Home', items: [bm('Alpha', 'https://alpha.example.com')] } });
  const png = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#e33"/></svg>',
  );
  await newtab.locator('.tile-wrap').hover();
  await newtab.getByRole('button', { name: 'Edit Alpha' }).click();
  await newtab.setInputFiles('#bmIconFile', { name: 'red.svg', mimeType: 'image/svg+xml', buffer: png });
  await expect(newtab.locator('#bmIconPrev img')).toBeVisible();
  await newtab.click('#bmSave');
  await expect(newtab.locator('.tile-own')).toHaveCount(1);
  const read = () =>
    newtab.evaluate(async () => {
      const sync = await chrome.storage.sync.get('set0');
      const ic = (sync.set0 as { items: { ic?: string }[] } | undefined)?.items[0]?.ic ?? '';
      const local = ic ? await chrome.storage.local.get('ic_' + ic) : {};
      return { ic, local: String(local['ic_' + ic] ?? '').slice(0, 15) };
    });
  await expect.poll(async () => (await read()).ic).toMatch(/^[a-z0-9]{8}$/);
  const saved = await read();
  expect(saved.ic).toMatch(/^[a-z0-9]{8}$/);
  expect(saved.local).toMatch(/^data:image\//);
  await newtab.reload();
  await expect(newtab.locator('.tile-own')).toHaveCount(1);
  await newtab.locator('.tile-wrap').hover();
  await newtab.getByRole('button', { name: 'Edit Alpha' }).click();
  await newtab.click('#bmIconClear');
  await newtab.click('#bmSave');
  await expect(newtab.locator('.tile-own')).toHaveCount(0);
  expect(await newtab.evaluate((ic) => chrome.storage.local.get('ic_' + ic).then((r) => Object.keys(r).length), saved.ic)).toBe(0);
});

test('a bookmark can have its own background color and icon size', async ({ newtab }) => {
  await seed(newtab, { set0: { name: 'Home', items: [bm('Alpha', 'https://alpha.example.com')] } });
  await newtab.locator('.tile-wrap').hover();
  await newtab.getByRole('button', { name: 'Edit Alpha' }).click();
  await newtab.click('label[for="bm-bg-3b82f6"]');
  await newtab.locator('#bmScale').fill('140');
  await expect(newtab.locator('#bmScaleOut')).toHaveText('140%');
  await expect(newtab.locator('#bmIconPrev')).toHaveCSS('background-color', 'rgb(59, 130, 246)');
  await newtab.click('#bmSave');
  const icon = newtab.locator('.tile-icon');
  await expect(icon).toHaveCSS('background-color', 'rgb(59, 130, 246)');
  await expect(icon).toHaveCSS('color', 'rgb(255, 255, 255)');
  expect(await newtab.locator('.tile-letter').evaluate((e) => getComputedStyle(e).scale)).toBe('1.4');
  await expect
    .poll(() => newtab.evaluate(async () => ((await chrome.storage.sync.get('set0')).set0 as { items: object[] }).items[0]))
    .toEqual({ name: 'Alpha', url: 'https://alpha.example.com', bg: '#3b82f6', sc: 140 });
  // Back to no color and the normal size.
  await newtab.locator('.tile-wrap').hover();
  await newtab.getByRole('button', { name: 'Edit Alpha' }).click();
  await expect(newtab.locator('#bm-bg-3b82f6')).toBeChecked();
  await newtab.click('label[for="bm-bg-none"]');
  await newtab.locator('#bmScale').fill('100');
  await newtab.click('#bmSave');
  await expect(icon).not.toHaveCSS('background-color', 'rgb(59, 130, 246)');
});

test.describe('project links', () => {
  const card = (links: { n: string; u: string }[], extra: Record<string, unknown> = {}) => ({
    wl: ['l1'],
    w_l1: { id: 'l1', type: 'links', fx: 1, fy: 0, w: 300, h: 300, d: { order: ['pa'], cur: 0 } },
    p_pa: { name: 'Site', hue: 1, links },
    ...extra,
  });
  const L = (n: number) => Array.from({ length: n }, (_, i) => ({ n: 'L' + i, u: `https://l${i}.example.com/` }));

  test('add a project, add links, keep them after a reload, and store each project on its own', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.click('#tab-widgets');
    await newtab.getByRole('button', { name: 'Project links' }).click();
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.pl-tab[aria-selected="true"]')).toHaveText('My project');
    await newtab.getByRole('button', { name: 'Add links' }).click();
    await newtab.locator('.pl-url').fill('github.com/you/app');
    await newtab.getByLabel('Link name').fill('Repo');
    await newtab.keyboard.press('Enter');
    await newtab.locator('.pl-url').fill('https://docs.example.com/guide');
    await newtab.keyboard.press('Enter');
    await newtab.getByRole('button', { name: 'Done' }).click();
    await expect(newtab.locator('.pl-name')).toHaveText(['Repo', 'docs.example.com']);
    await expect(newtab.locator('.pl-link').first()).toHaveAttribute('href', 'https://github.com/you/app');
    await newtab.waitForTimeout(600);
    const all = await newtab.evaluate(() => chrome.storage.sync.get(null));
    const w = all['w_' + (all.wl as string[])[0]] as { d: { order: string[] } };
    expect(w.d.order).toHaveLength(1);
    expect((all['p_' + w.d.order[0]] as { links: unknown[] }).links).toHaveLength(2);
    await newtab.reload();
    await expect(newtab.locator('.pl-name')).toHaveText(['Repo', 'docs.example.com']);
  });

  test('the + chip adds a project and the arrow keys switch projects', async ({ newtab }) => {
    await seed(newtab, card(L(2)));
    await newtab.getByRole('button', { name: 'Add a project' }).click();
    await newtab.locator('.pl-pname').fill('Blog');
    await newtab.getByRole('button', { name: 'Done' }).click();
    await expect(newtab.locator('.pl-tab:not(.pl-add)')).toHaveText(['Site', 'Blog']);
    await newtab.locator('.pl-tab[aria-selected="true"]').focus();
    await newtab.keyboard.press('ArrowLeft');
    await expect(newtab.locator('.pl-tab[aria-selected="true"]')).toHaveText('Site');
    await expect(newtab.locator('.pl-tab[aria-selected="true"]')).toBeFocused();
    await expect(newtab.locator('.pl-name')).toHaveText(['L0', 'L1']);
  });

  test('Open all opens every link, and asks first when there are more than 6', async ({ context, newtab }) => {
    await seed(newtab, card(L(2)));
    const before = context.pages().length;
    await newtab.getByRole('button', { name: 'Open all 2' }).click();
    await expect.poll(() => context.pages().length).toBe(before + 2);
    await seed(newtab, { p_pa: { name: 'Site', hue: 1, links: L(7) } });
    await newtab.getByRole('button', { name: 'Open all 7' }).click();
    await expect(newtab.getByRole('button', { name: 'Open 7 tabs' })).toBeFocused();
    await newtab.getByRole('button', { name: 'Cancel' }).click();
    expect(context.pages().length).toBe(before + 2);
  });

  test('Alt and an arrow key reorder links while editing', async ({ newtab }) => {
    await seed(newtab, card(L(3)));
    await newtab.getByRole('button', { name: 'Edit links' }).click();
    await newtab.locator('.pl-link').first().focus();
    await newtab.keyboard.press('Alt+ArrowDown');
    await expect(newtab.locator('.pl-name')).toHaveText(['L1', 'L0', 'L2']);
    await expect(newtab.locator('.pl-link').nth(1)).toBeFocused();
    await newtab.getByRole('button', { name: 'Remove L2' }).click();
    await expect(newtab.locator('.pl-name')).toHaveText(['L1', 'L0']);
  });

  test('delete a project and bring it back with Undo', async ({ newtab }) => {
    await seed(newtab, card(L(2)));
    await newtab.getByRole('button', { name: 'Edit links' }).click();
    await newtab.getByRole('button', { name: 'Delete project' }).click();
    await expect(newtab.locator('.pl-tab:not(.pl-add)')).toHaveCount(0);
    await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('p_pa').then((r) => r.p_pa ?? null))).toBeNull();
    await newtab.getByRole('button', { name: 'Undo' }).click();
    await expect(newtab.locator('.pl-tab:not(.pl-add)')).toHaveText(['Site']);
    await expect(newtab.locator('.pl-name')).toHaveText(['L0', 'L1']);
  });

  test('paste a link on the card to add it', async ({ newtab }) => {
    await seed(newtab, card(L(1)));
    await newtab.locator('.pl-link').first().focus();
    await newtab.evaluate(() => {
      const dt = new DataTransfer();
      dt.setData('text', 'figma.com/file/abc');
      document.activeElement!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true }));
    });
    await expect(newtab.locator('.pl-host')).toHaveText(['l0.example.com', 'figma.com']);
    await expect(newtab.locator('#editor')).toBeHidden();
  });

  test('the backup carries the projects inside the card', async ({ newtab }) => {
    await seed(newtab, card(L(2)));
    await expect(newtab.locator('.pl-link')).toHaveCount(2);
    await newtab.click('#gear');
    await newtab.click('#tab-more');
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
    const file = await download.path();
    const data = JSON.parse(await (await import('node:fs/promises')).readFile(file!, 'utf8'));
    expect(data.widgets[0].d.projects[0]).toMatchObject({ name: 'Site', links: L(2) });
    await newtab.evaluate(() => chrome.storage.sync.clear());
    await newtab.reload();
    await newtab.click('#gear');
    await newtab.setInputFiles('#backupInput', file!);
    await expect(newtab.locator('.pl-name')).toHaveText(['L0', 'L1']);
  });
});

test.describe('themes', () => {
  test('a built-in theme applies at once and shows as picked', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.getByRole('button', { name: 'True black' }).click();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-tone', 'black');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    expect(await newtab.evaluate(() => getComputedStyle(document.body.querySelector('#stage')!).backgroundColor)).toBe('rgb(0, 0, 0)');
    await expect(newtab.getByRole('button', { name: 'True black' })).toHaveAttribute('aria-pressed', 'true');
    await newtab.getByRole('button', { name: 'High contrast' }).click();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-tone', 'contrast');
  });

  test('your own color sets the accent and reports its contrast', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.locator('#seedIn').fill('#e4572e');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-seed', '');
    await expect(newtab.locator('#seedNote')).toContainText('to 1 on buttons');
    const accent = await newtab.evaluate(() => getComputedStyle(document.getElementById('stage')!).getPropertyValue('--accent'));
    expect(accent).toContain('from');
    await newtab.getByRole('button', { name: 'Default' }).click();
    await expect(newtab.locator('#stage')).not.toHaveAttribute('data-seed', '');
  });

  test('save, rename, keep after a reload, and delete your own theme', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.getByRole('button', { name: 'Ocean' }).click();
    await newtab.getByRole('button', { name: 'Save current look' }).click();
    const name = newtab.locator('#myThemes input');
    await expect(name).toHaveValue('My theme 1');
    await name.fill('Work');
    await name.press('Enter');
    await newtab.waitForTimeout(600);
    expect(await newtab.evaluate(() => chrome.storage.sync.get('themes').then((r) => r.themes.list[0].n))).toBe('Work');
    await newtab.getByRole('button', { name: 'Minimal' }).click();
    await newtab.reload();
    await newtab.click('#gear');
    await newtab.getByRole('button', { name: 'Use Work' }).click();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'swirl');
    await newtab.getByRole('button', { name: 'Delete Work' }).click();
    await expect(newtab.locator('#myThemes input')).toHaveCount(0);
  });

  test('a theme file exports and imports', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.getByRole('button', { name: 'Lavender' }).click();
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#themeExport')]);
    const file = (await download.path())!;
    const data = JSON.parse(await (await import('node:fs/promises')).readFile(file, 'utf8'));
    expect(data).toMatchObject({ app: 'Nex Tab', kind: 'theme', theme: { theme: 'glass', bg: 'halo', seed: '#7c5cc4' } });
    await newtab.getByRole('button', { name: 'Minimal' }).click();
    await newtab.setInputFiles('#themeInput', file);
    await expect(newtab.locator('#themeNote')).toContainText('Imported My Nex Tab theme');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'halo');
    await expect(newtab.locator('#myThemes input')).toHaveValue('My Nex Tab theme');
  });

  test('a separate dark look follows the computer and can be edited from light', async ({ newtab }) => {
    await newtab.emulateMedia({ colorScheme: 'light' });
    await newtab.click('#gear');
    await newtab.getByRole('button', { name: 'Glass', exact: true }).click();
    await newtab.click('label[for="split"]');
    await newtab.click('label[for="edit-for-dark"]');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    await newtab.click('label[for="bg-nebula"]');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'nebula');
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'glow');
    await newtab.emulateMedia({ colorScheme: 'dark' });
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'nebula');
    await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('settings').then((r) => [r.settings?.bg, r.settings?.bgD]))).toEqual(['glow', 'nebula']);
  });
});

test.describe('studio', () => {
  test('the side panel page opens straight into the settings and changes every open new tab', async ({ context, extId, newtab }) => {
    const studio = await context.newPage();
    await studio.setViewportSize({ width: 380, height: 800 });
    await studio.goto(`chrome-extension://${extId}/studio.html`);
    await expect(studio).toHaveURL(/newtab\.html\?studio$/);
    await expect(studio.locator('#panel')).toHaveClass(/open/);
    await expect(studio.locator('#panel h2')).toHaveText('Nex Tab Studio');
    await expect(studio.locator('#q')).toBeHidden();
    await expect(studio.locator('#studioBtn')).toBeHidden();
    await studio.keyboard.press('Escape');
    await expect(studio.locator('#panel')).toHaveClass(/open/);
    await studio.getByRole('button', { name: 'Sunset' }).click();
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'gradient');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-seed', '');
  });

  test('the settings panel offers to open in the side panel', async ({ newtab }) => {
    await newtab.click('#gear');
    await expect(newtab.getByRole('button', { name: 'Open in the side panel' })).toBeVisible();
  });
});

test.describe('window colors', () => {
  test('the downloaded theme is a valid Chrome theme that matches the page', async ({ context, newtab }) => {
    const { execFileSync } = await import('node:child_process');
    const { mkdtempSync, readFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const path = await import('node:path');
    await newtab.click('#gear');
    await newtab.getByRole('button', { name: 'Forest' }).click();
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#frameDownload')]);
    expect(download.suggestedFilename()).toBe('nex-tab-theme.zip');
    const out = mkdtempSync(path.join(tmpdir(), 'nxtheme-'));
    execFileSync('python3', ['-I', '-c', 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', (await download.path())!, out]);
    const dir = path.join(out, 'nex-tab-theme');
    const m = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    expect(m.manifest_version).toBe(3);
    expect(readFileSync(path.join(dir, 'manifest.json')).length).toBeLessThan(2048);
    const c = m.theme.colors as Record<string, number[]>;
    expect(Object.keys(c)).toHaveLength(24);
    const lum = (rgb: number[]) => rgb.map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const ratio = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    expect(ratio(c.tab_text, c.toolbar)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(c.omnibox_text, c.omnibox_background)).toBeGreaterThanOrEqual(4.5);
    const bg = await newtab.evaluate(() => getComputedStyle(document.getElementById('wall')!).backgroundColor);
    expect(bg).not.toBe('rgba(0, 0, 0, 0)');
    const cdp = await context.browser()!.newBrowserCDPSession();
    const r = (await cdp.send('Extensions.loadUnpacked' as never, { path: dir } as never)) as { id: string };
    expect(r.id).toMatch(/^[a-p]{32}$/);
  });

  test('copy color puts the main color on the clipboard', async ({ context, newtab }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await newtab.click('#gear');
    await newtab.getByRole('button', { name: 'True black' }).click();
    await newtab.click('#frameCopy');
    await expect(newtab.locator('#frameNote')).toHaveText('Copied #000000. Paste it as the custom color in Customize Chrome.');
  });
});
