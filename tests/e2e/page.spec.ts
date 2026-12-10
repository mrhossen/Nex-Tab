import { readFileSync } from 'node:fs';
import { expect, go, seed, test } from './fixtures';

// Keep every test offline: any web address the page opens gets a tiny local reply.
test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\//, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub</title>ok' }));
});

const bm = (name: string, url: string, key?: string) => ({ name, url, ...(key ? { key } : {}) });

/** Adds a widget from the gallery, in the shape a new one starts in: Large for Project links, else the small square when it has one. */
async function add(page: import('@playwright/test').Page, name: string): Promise<void> {
  await page.click('#gear');
  await go(page, 'widgets');
  await page.click('#wGal');
  await page.getByRole('tab', { name: new RegExp(`^${name}( ?New)?$`) }).click();
  await expect(page.locator('#gal h3')).toHaveText(name);
  const figs = page.locator('#gal .gal-fig');
  await expect(figs.first()).toBeVisible();
  const first = figs.filter({ has: page.locator(`[data-z="${name === 'Project links' ? 'l' : 's'}"]`) });
  await ((await first.count()) ? first : figs).first().getByRole('button', { name: /^Add the / }).click();
  await page.keyboard.press('Escape');
}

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

  test('pages switch from the bar, the keyboard and the wheel', async ({ newtab }) => {
    await seed(newtab, {
      settings: { sets: '2' },
      set0: { name: 'Home', items: [bm('A', 'https://a.example.com')] },
      set1: { name: 'Work', items: [bm('W', 'https://w.example.com')] },
    });
    const marks = newtab.locator('#pgRail .pg-mark[data-n]');
    await expect(marks).toHaveCount(2);
    await expect(marks.first()).toHaveAttribute('aria-current', 'page');
    await marks.nth(1).click();
    await expect(newtab.locator('.tile-name')).toHaveText(['W']);
    await newtab.locator('body').click({ position: { x: 600, y: 5 } });
    await newtab.keyboard.press('PageUp');
    await expect(newtab.locator('.tile-name')).toHaveText(['A']);
    await newtab.keyboard.press('Alt+Digit2');
    await expect(newtab.locator('.tile-name')).toHaveText(['W']);
    await newtab.mouse.move(640, 400);
    await newtab.mouse.wheel(0, -120);
    await expect(newtab.locator('.tile-name')).toHaveText(['A']);
    // A new tab opens on the page last shown.
    await marks.nth(1).click();
    await expect(marks.nth(1)).toHaveAttribute('aria-current', 'page');
    await newtab.reload();
    await expect(newtab.locator('.tile-name')).toHaveText(['W']);
  });

  test('pages can be added, renamed and deleted with Undo', async ({ newtab }) => {
    await expect(newtab.locator('#pageRail')).toHaveCount(0);
    await newtab.click('#gear');
    await go(newtab, 'pages');
    await newtab.click('#pgAdd');
    const marks = newtab.locator('#pgRail .pg-mark[data-n]');
    await expect(marks).toHaveCount(2);
    await expect(marks.nth(1)).toHaveAttribute('aria-current', 'page');
    const name = newtab.locator('#pgList li').nth(1).locator('input');
    await name.fill('Study');
    await name.press('Enter');
    await expect(marks.nth(1)).toHaveAttribute('data-name', 'Study');
    await newtab.keyboard.press('Escape');
    await marks.nth(1).click({ button: 'right' });
    await newtab.locator('#pgMenu').getByRole('button', { name: 'Delete' }).click();
    await expect(newtab.locator('#pgMenu p')).toHaveText('Delete Study with its bookmarks and widgets?');
    await newtab.locator('#pgMenu').getByRole('button', { name: 'Delete' }).click();
    await expect(newtab.locator('#pageRail')).toBeHidden();
    await newtab.locator('#pgToast').getByText('Undo').click();
    await expect(marks).toHaveCount(2);
    await expect(marks.nth(1)).toHaveAttribute('data-name', 'Study');
  });

  test('each page keeps its own layout', async ({ newtab }) => {
    await seed(newtab, { settings: { sets: '2', search: false } });
    await expect(newtab.locator('#pgRail .pg-mark[data-n]')).toHaveCount(2);
    await expect(newtab.locator('#q')).toBeHidden();
    await newtab.click('#gear');
    await newtab.locator('#opSearch').click();
    await expect(newtab.locator('#q')).toBeVisible();
    await newtab.keyboard.press('Escape');
    await newtab.locator('#pgRail .pg-mark[data-n]').nth(1).click();
    await expect(newtab.locator('#q')).toBeHidden();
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
    await go(newtab, 'bg');
    await newtab.click('label[for="bg-aurora"]');
    await go(newtab, 'more');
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
    await go(newtab, 'bg');
    await expect(newtab.locator('#swatches')).toBeVisible();
    await newtab.click('label[for="bgKind-s"]');
    await newtab.click('label[for="bg-nebula"]');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'nebula');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-scene', '');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    await expect(newtab.locator('#swatches')).toBeHidden();
    // Colors lists the color backgrounds; the palette returns once one of them is chosen.
    await newtab.click('label[for="bgKind-c"]');
    await expect(newtab.locator('#swatches')).toBeHidden();
    await newtab.click('label[for="bg-glow"]');
    await expect(newtab.locator('#swatches')).toBeVisible();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'light');
    await expect(newtab.locator('#wall')).not.toHaveAttribute('data-scene', '');
  });

  test('with the bar and bookmarks off the page still links to settings', async ({ newtab }) => {
    await seed(newtab, { settings: { search: false, bookmarks: false } });
    await expect(newtab.locator('#empty')).toBeVisible();
    await newtab.click('#emptyOpen');
    await expect(newtab.locator('#panel')).toHaveClass(/open/);
    await expect(newtab.locator('#pane-home')).toBeVisible();
    await expect(newtab.locator('#opSearch')).toBeVisible();
  });
});

test.describe('widgets', () => {
  const stored = (page: import('@playwright/test').Page) =>
    page.evaluate(() => chrome.storage.sync.get(null).then((all) => ((all.wl ?? []) as string[]).map((id) => all['w_' + id] as Record<string, unknown>)));

  test('a sticky note keeps its text after a reload', async ({ newtab }) => {
    await add(newtab, 'Sticky note');
    await expect(newtab.locator('.nw[data-type="note"]')).toHaveAttribute('data-k', 'tint');
    await newtab.locator('.nw-ta').fill('hello from a note');
    await newtab.waitForTimeout(1500);
    await newtab.reload();
    await expect(newtab.locator('.nw-ta')).toHaveValue('hello from a note');
  });

  test('the page holds 8 small squares, and remove offers Undo', async ({ newtab }) => {
    for (const name of ['Project links', 'To-do list', 'Year progress', 'Countdown', 'Habit dots']) await add(newtab, name);
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.nw-slot')).toHaveCount(5);
    await newtab.click('#gear');
    await expect(newtab.locator('#wRoomOut')).toHaveText('8 of 8 squares used');
    await newtab.click('#wGal');
    await newtab.getByRole('tab', { name: 'Sticky note' }).click();
    await expect(newtab.locator('#gal .gal-cap .w-btn2').first()).toBeDisabled();
    await newtab.keyboard.press('Escape');
    await newtab.getByRole('button', { name: 'Year progress options' }).click();
    await newtab.getByRole('button', { name: 'Remove from the page' }).click();
    await expect(newtab.locator('.nw-slot')).toHaveCount(4);
    await newtab.getByRole('button', { name: 'Undo' }).click();
    await expect(newtab.locator('.nw-slot')).toHaveCount(5);
    // Cards never sit on top of each other.
    const boxes = await newtab.locator('.nw-slot').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON() as DOMRect));
    for (const a of boxes) for (const b of boxes) if (a !== b) expect(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top).toBe(true);
  });

  test('arrow keys move a card a grid step, and Shift with an arrow changes its size', async ({ newtab }) => {
    await add(newtab, 'Year progress');
    const slot = newtab.locator('.nw-slot');
    await slot.focus();
    const before = await slot.boundingBox();
    await newtab.keyboard.press('ArrowDown');
    await newtab.keyboard.press('ArrowLeft');
    const after = await slot.boundingBox();
    expect(after!.y - before!.y).toBe(86);
    expect(before!.x - after!.x).toBe(86);
    await newtab.keyboard.press('Shift+ArrowRight');
    await expect(newtab.locator('.nw')).toHaveAttribute('data-z', 'm');
    expect((await slot.boundingBox())!.width).toBe(328);
    await expect.poll(async () => (await stored(newtab))[0]).toMatchObject({ z: 'm', a: 'tr', gx: 1, gy: 1 });
  });

  test('drag a card and it snaps to the nearest corner on the grid', async ({ newtab }) => {
    await add(newtab, 'Year progress');
    await newtab.keyboard.press('Escape');
    const box = (await newtab.locator('.nw-slot').boundingBox())!;
    const vp = newtab.viewportSize()!;
    await newtab.mouse.move(box.x + 20, box.y + 20);
    await newtab.mouse.down();
    await newtab.mouse.move(120, vp.height - 200, { steps: 8 });
    await expect(newtab.locator('.nw-ghost')).toBeVisible();
    await newtab.mouse.up();
    await expect.poll(async () => (await stored(newtab))[0]).toMatchObject({ a: 'bl' });
    const w = (await stored(newtab))[0];
    expect(Number.isInteger(w.gx) && Number.isInteger(w.gy)).toBe(true);
    const at = (await newtab.locator('.nw-slot').boundingBox())!;
    expect(at.x).toBe(16 + (w.gx as number) * 86);
  });

  test('options change the design, style, color and picture, and sync', async ({ newtab }) => {
    await add(newtab, 'Year progress');
    await newtab.getByRole('button', { name: 'Year progress options' }).click();
    await newtab.locator('#nwPop label', { hasText: 'Ring' }).click();
    await newtab.locator('#nwPop label', { hasText: 'Solid' }).click();
    await newtab.getByRole('button', { name: 'Color 3' }).click();
    const card = newtab.locator('.nw');
    await expect(card).toHaveAttribute('data-v', 'ring');
    await expect(card).toHaveAttribute('data-k', 'solid');
    await expect(card.locator('.nw-ring')).toBeVisible();
    await newtab.locator('#nwPop label', { hasText: 'Photo' }).click();
    await newtab.getByRole('button', { name: 'Dunes' }).click();
    await expect(card).toHaveAttribute('data-lit', '');
    expect(await card.evaluate((e) => e.style.getPropertyValue('--pic'))).toContain('data:image/svg+xml');
    await newtab.locator('#nwPop label', { hasText: 'Pattern' }).click();
    await newtab.getByRole('button', { name: 'Ripples' }).click();
    await expect(card).toHaveAttribute('data-p', 'ripples');
    await expect.poll(async () => (await stored(newtab))[0]).toMatchObject({ v: 'ring', k: 'pat', c: 3, b: 'dunes', p: 'ripples' });
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#nwPop')).toBeHidden();
    await expect(newtab.locator('.nw-slot')).toBeFocused();
  });

  test('a size that does not fit is refused', async ({ newtab }) => {
    await seed(newtab, { wl: ['a1', 'b1'], w_a1: { id: 'a1', type: 'links', z: 'l', a: 'tl', gx: 0, gy: 0, d: {} }, w_b1: { id: 'b1', type: 'todo', z: 'l', a: 'tr', gx: 0, gy: 0, d: {} } });
    await newtab.getByRole('button', { name: 'Project links options' }).click();
    await newtab.locator('#nwPop label', { hasText: 'XL' }).click();
    await expect(newtab.locator('#nwPop')).toContainText('That size does not fit');
    await expect(newtab.locator('.nw[data-type="links"]')).toHaveAttribute('data-z', 'l');
  });

  test('widgets from before 0.10 come over in the nearest shape, with their text and color', async ({ newtab }) => {
    await seed(newtab, {
      wl: ['n1', 'c1'],
      w_n1: { id: 'n1', type: 'note', fx: 0, fy: 0, w: 240, h: 200, d: { text: 'old note', color: 1 } },
      w_c1: { id: 'c1', type: 'countdown', fx: 1, fy: 1, w: 220, h: 150, d: { title: 'Trip', date: '2030-01-01' } },
    });
    await expect(newtab.locator('.nw-ta')).toHaveValue('old note');
    await expect(newtab.locator('.nw[data-type="note"]')).toHaveAttribute('data-z', 's');
    await expect(newtab.locator('.nw[data-type="countdown"]')).toContainText('Trip');
    await expect.poll(async () => (await stored(newtab)).map((w) => [w.z, w.k, w.c, 'fx' in w])).toEqual([['s', 'tint', 2, false], ['s', 'card', 0, false]]);
  });

  test('to-do: add tasks on the edit page and tick them on the card', async ({ newtab }) => {
    await add(newtab, 'To-do list');
    await newtab.getByRole('button', { name: 'Add tasks' }).click();
    for (const t of ['Milk', 'Bread']) {
      await newtab.getByLabel('Add a task').fill(t);
      await newtab.keyboard.press('Enter');
    }
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.nw .nw-task')).toHaveText(['Milk', 'Bread']);
    await newtab.locator('.nw .nw-task input').first().check();
    await expect(newtab.locator('.nw .nw-k')).toHaveText('To-do · 1 left');
  });

  test('clock shows the time in each design, and a flip clock in a pill', async ({ newtab }) => {
    await seed(newtab, {
      wl: ['k1', 'k2'],
      w_k1: { id: 'k1', type: 'clock', z: 's', v: 'analog', k: 'card', c: 0, a: 'tr', gx: 0, gy: 0, d: {} },
      w_k2: { id: 'k2', type: 'clock', z: 'p', v: 'flip', k: 'card', c: 0, a: 'tr', gx: 0, gy: 2, d: {} },
    });
    await expect(newtab.locator('.nw[data-type="clock"] .nw-dial')).toHaveCount(1);
    await expect(newtab.locator('.nw[data-type="clock"][data-z="p"]')).toHaveAttribute('aria-label', /\d{1,2}:\d{2}/);
  });

  test('multi-city clock: add a city by time zone, and it syncs', async ({ newtab }) => {
    await add(newtab, 'Multi-city clock');
    await expect(newtab.locator('.nw[data-type="world"]')).toContainText('London');
    await newtab.keyboard.press('Escape');
    await newtab.getByRole('button', { name: 'Multi-city clock options' }).click();
    await newtab.getByRole('button', { name: 'Edit', exact: true }).click();
    await newtab.getByLabel('Time zone').fill('Asia/Dhaka');
    await newtab.getByLabel('City name').fill('Home');
    await newtab.keyboard.press('Enter');
    await expect(newtab.getByRole('button', { name: 'Remove Home' })).toBeVisible();
    await newtab.getByLabel('Time zone').fill('Not/AZone');
    await newtab.keyboard.press('Enter');
    await expect(newtab.locator('#nwPop')).toContainText('Pick a time zone from the list.');
    await newtab.waitForTimeout(800);
    await expect.poll(async () => ((await stored(newtab))[0]?.d as { cities: string[][] } | undefined)?.cities.at(-1)).toEqual(['Home', 'Asia/Dhaka']);
  });

  test('birthdays and events: add one, it shows next up, syncs, and the calendar marks it', async ({ newtab }) => {
    await add(newtab, 'Birthdays and events');
    await newtab.keyboard.press('Escape');
    await newtab.locator('.nw[data-type="events"]').getByRole('button', { name: 'Add one' }).click();
    const d = new Date();
    d.setDate(d.getDate() + 3);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    await newtab.getByLabel('Name', { exact: true }).fill('Maya');
    await newtab.getByLabel('Date').fill(key.replace(/^\d{4}/, '1990'));
    await newtab.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(newtab.getByRole('button', { name: 'Delete Maya' })).toBeVisible();
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.nw[data-type="events"]')).toContainText('Maya');
    await expect(newtab.locator('.nw[data-type="events"]')).toContainText(/In 3 days/);
    await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('ev').then((r) => r.ev))).toEqual([{ n: 'Maya', k: 'b', d: key.replace(/^\d{4}/, '1990'), yr: true }]);
    await add(newtab, 'Calendar');
    await newtab.keyboard.press('Escape');
    await newtab.getByRole('button', { name: 'Calendar options' }).click();
    await newtab.locator('#nwPop label', { hasText: 'Week' }).click();
    // Events from another device arrive through sync, and the calendar marks today's.
    const today = await newtab.evaluate(() => new Date().toLocaleDateString('sv'));
    await seed(newtab, { ev: [{ n: 'Launch', k: 'e', d: today, yr: false }] });
    await expect(newtab.locator('.nw[data-type="events"]')).toContainText('Launch');
    await expect(newtab.locator('.nw[data-type="cal"] .on.ev')).toHaveCount(1);
  });

  test('note: lined and mono designs keep the text', async ({ newtab }) => {
    await add(newtab, 'Note');
    await newtab.locator('.nw[data-type="pad"] .nw-ta').fill('plain words');
    await newtab.keyboard.press('Escape');
    await newtab.getByRole('button', { name: 'Note options' }).click();
    await newtab.locator('#nwPop label', { hasText: 'Lined' }).click();
    await expect(newtab.locator('.nw[data-type="pad"]')).toHaveAttribute('data-v', 'lined');
    await expect(newtab.locator('.nw[data-type="pad"] .nw-ta')).toHaveValue('plain words');
  });

  test('the gallery shows every shape, and Add puts that shape on the page', async ({ newtab }) => {
    await newtab.click('#gear');
    await go(newtab, 'widgets');
    await newtab.click('#wGal');
    await expect(newtab.locator('#gal')).toBeVisible();
    await newtab.getByRole('tab', { name: /Calendar/ }).click();
    await expect(newtab.locator('#gal .gal-fig')).toHaveCount(5);
    await newtab.getByRole('button', { name: 'Add the medium Calendar to the page' }).click();
    await expect(newtab.locator('#gal .gal-say')).toContainText('Added the medium Calendar');
    await expect(newtab.locator('#gal .gal-fig .w-btn2').first()).toBeDisabled();
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#gal')).toBeHidden();
    await expect(newtab.locator('.nw[data-type="cal"]')).toHaveAttribute('data-z', 'm');
  });

  test('calculator answers as you type, converts units and keeps the sum on Enter', async ({ newtab }) => {
    await add(newtab, 'Calculator');
    const f = newtab.getByLabel('Sum');
    await f.fill('18% of 240');
    await expect(newtab.locator('.nw-calc-out')).toHaveText('= 43.2');
    await f.fill('5 kg in lb');
    await expect(newtab.locator('.nw-calc-out')).toHaveText('= 11.0231 lb');
    await f.press('Enter');
    await expect.poll(async () => ((await stored(newtab))[0]?.d as { hist?: unknown[] } | undefined)?.hist).toEqual([{ q: '5 kg in lb', a: '11.0231 lb' }]);
  });

  test('water counts glasses, and breaks count down and glow when due', async ({ newtab }) => {
    await add(newtab, 'Water and breaks');
    await newtab.keyboard.press('Escape');
    await newtab.getByRole('button', { name: 'Add a glass of water' }).click();
    await newtab.getByRole('button', { name: 'Add a glass of water' }).click();
    await expect(newtab.locator('.nw[data-type="water"]')).toHaveAttribute('aria-label', 'Water, 2 of 8 glasses');
    await newtab.getByRole('button', { name: 'Water and breaks options' }).click();
    await newtab.locator('#nwPop label', { hasText: 'Breaks' }).click();
    await newtab.keyboard.press('Escape');
    await newtab.locator('.nw[data-type="water"]').getByRole('button', { name: 'Start' }).click();
    await expect(newtab.locator('.nw[data-type="water"]')).toHaveAttribute('aria-label', 'Breaks, 45 min to go');
    await expect.poll(async () => ((await stored(newtab))[0]?.d as { next?: number } | undefined)?.next).toBeGreaterThan(0);
    const [w] = await stored(newtab);
    await seed(newtab, { ['w_' + w.id]: { ...w, d: { ...(w.d as object), next: Date.now() - 1000 } } });
    await expect(newtab.locator('.nw[data-type="water"]')).toHaveAttribute('data-due', '');
  });

  test('pomodoro: Start shows the time left in the tab title, and Skip moves to the break', async ({ newtab }) => {
    await add(newtab, 'Pomodoro timer');
    await newtab.keyboard.press('Escape');
    await newtab.locator('.nw[data-type="timer"]').getByRole('button', { name: 'Start' }).click();
    await expect(newtab).toHaveTitle(/^2[45]:\d\d · Work$/);
    await newtab.getByRole('button', { name: 'Pomodoro timer options' }).click();
    await newtab.locator('#nwPop label', { hasText: 'Rounds' }).click();
    await newtab.keyboard.press('Escape');
    await newtab.getByRole('button', { name: 'Skip to the break' }).click();
    await expect(newtab.locator('.nw[data-type="timer"]')).toContainText('Break');
    await expect(newtab).toHaveTitle('New Tab');
    await expect.poll(async () => (await stored(newtab))[0]?.d).toMatchObject({ mode: 'break', round: 1 });
  });

  test('reading list: add a link, rename it, tick it off, and paste one on the card', async ({ newtab }) => {
    await add(newtab, 'Reading list');
    await newtab.keyboard.press('Escape');
    await newtab.locator('.nw[data-type="read"]').getByRole('button', { name: 'Add a link' }).click();
    await newtab.getByLabel('Link', { exact: true }).fill('example.com/blog/a-post');
    await newtab.keyboard.press('Enter');
    await newtab.getByLabel('Name for example.com/blog/a-post').fill('A post');
    await newtab.getByLabel('Name for example.com/blog/a-post').press('Tab');
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.nw-rl-a')).toHaveText('A post');
    await newtab.getByLabel('Read A post').check();
    await expect(newtab.locator('.nw-rl.done')).toHaveCount(1);
    await newtab.locator('.nw-slot').focus();
    await newtab.locator('.nw-slot').evaluate((el) => {
      const dt = new DataTransfer();
      dt.setData('text', 'https://news.example.org/today');
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await expect(newtab.locator('.nw-rl-a').first()).toHaveText('news.example.org/today');
    await expect.poll(async () => ((await stored(newtab))[0]?.d as { items?: unknown[] } | undefined)?.items).toHaveLength(2);
  });

  test('weather stays offline until you type a city, then asks Open-Meteo and keeps the answer', async ({ newtab, context }) => {
    const asked: string[] = [];
    await context.route(/open-meteo\.com/, (route) => {
      const url = route.request().url();
      asked.push(url);
      const h = { 'access-control-allow-origin': '*' };
      if (url.includes('geocoding')) return route.fulfill({ headers: h, json: { results: [{ name: 'Lisbon', latitude: 38.72, longitude: -9.14, country: 'Portugal', timezone: 'Europe/Lisbon' }] } });
      return route.fulfill({ headers: h, json: {
        current: { time: '2026-12-03T10:00', temperature_2m: 17.4, apparent_temperature: 16, precipitation: 0, weather_code: 1, wind_speed_10m: 9, is_day: 1 },
        hourly: { time: Array.from({ length: 24 }, (_, i) => `2026-12-03T${String(i).padStart(2, '0')}:00`), temperature_2m: Array(24).fill(17), weather_code: Array(24).fill(1), precipitation_probability: Array(24).fill(0) },
        daily: { time: ['2026-12-03', '2026-12-04'], temperature_2m_min: [11, 12], temperature_2m_max: [18, 19], weather_code: [1, 3], precipitation_probability_max: [0, 10] },
      } });
    });
    await add(newtab, 'Weather');
    await newtab.keyboard.press('Escape');
    await newtab.waitForTimeout(300);
    expect(asked).toEqual([]);
    await newtab.locator('.nw[data-type="weather"]').getByRole('button', { name: 'Type your city' }).click();
    await newtab.getByLabel('City', { exact: true }).fill('Lisbon');
    await newtab.keyboard.press('Enter');
    await newtab.getByRole('button', { name: 'Lisbon, Portugal' }).click();
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.nw[data-type="weather"]')).toHaveAttribute('aria-label', /^Weather in Lisbon: 63°/);
    expect(asked.filter((u) => u.includes('api.open-meteo.com/v1/forecast'))).toHaveLength(1);
    expect(asked.every((u) => !/email|name=[^L]/.test(u))).toBe(true);
    await newtab.reload();
    await expect(newtab.locator('.nw[data-type="weather"]')).toHaveAttribute('aria-label', /^Weather in Lisbon: 63°/);
    expect(asked.filter((u) => u.includes('/v1/forecast'))).toHaveLength(1);
  });

  test('exchange rate: pick a pair, read the rate, and keep a rate for the chart', async ({ newtab, context }) => {
    const asked: string[] = [];
    await context.route(/open\.er-api\.com/, (route) => {
      asked.push(route.request().url());
      return route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { result: 'success', rates: { USD: 1, BDT: 122.1, EUR: 0.92, GBP: 0.79, INR: 84.4, JPY: 151 } } });
    });
    await add(newtab, 'Exchange rate');
    await newtab.keyboard.press('Escape');
    expect(asked).toEqual([]);
    await newtab.locator('.nw[data-type="fx"]').getByRole('button', { name: 'Pick currencies' }).click();
    await newtab.getByLabel('From', { exact: true }).selectOption('USD');
    await newtab.getByLabel('To', { exact: true }).selectOption('BDT');
    await newtab.getByRole('button', { name: 'Add pair' }).click();
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.nw[data-type="fx"]')).toHaveAttribute('aria-label', /1 USD is 122\.10 BDT/);
    expect(asked).toHaveLength(1);
    const h = await newtab.evaluate(() => chrome.storage.local.get('fxh').then((r) => r.fxh as object));
    expect(Object.keys(h)).toEqual(['USDBDT']);
  });

  test('moon and sun and prayer times work out the day from the place', async ({ newtab }) => {
    await add(newtab, 'Prayer times');
    await newtab.keyboard.press('Escape');
    await newtab.getByRole('button', { name: 'Prayer times options' }).click();
    await newtab.getByRole('button', { name: 'Edit', exact: true }).click();
    await newtab.getByLabel('Place').fill('Dhaka');
    await newtab.getByRole('button', { name: 'Set place' }).click();
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.nw[data-type="prayer"]')).toHaveAttribute('aria-label', /^Prayer times in Dhaka\. Next is (Fajr|Dhuhr|Asr|Maghrib|Isha) at /);
    await add(newtab, 'Moon and sun');
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('.nw[data-type="sky"]')).toHaveAttribute('aria-label', /^Moon and sun\. (New moon|Waxing|First|Full|Waning|Last)/);
  });

  test('recently closed and most visited ask Chrome first, and are not added without a yes', async ({ newtab }) => {
    await newtab.evaluate(() => {
      (window as unknown as { asks: unknown[] }).asks = [];
      chrome.permissions.request = ((p: unknown) => ((window as unknown as { asks: unknown[] }).asks.push(p), Promise.resolve(false))) as typeof chrome.permissions.request;
    });
    await add(newtab, 'Most visited');
    await newtab.waitForTimeout(300);
    await expect(newtab.locator('.nw-slot')).toHaveCount(0);
    expect(await newtab.evaluate(() => (window as unknown as { asks: unknown[] }).asks)).toEqual([{ permissions: ['topSites'] }]);
    await newtab.evaluate(() => (chrome.permissions.request = (() => Promise.resolve(true)) as typeof chrome.permissions.request));
    await add(newtab, 'Recently closed tabs');
    await expect(newtab.locator('.nw[data-type="closed"]')).toBeVisible();
  });

  test('every widget draws in the gallery in every shape and style without an error', async ({ newtab }) => {
    const errs: string[] = [];
    newtab.on('pageerror', (e) => errs.push(e.message));
    await newtab.click('#gear');
    await go(newtab, 'widgets');
    await newtab.click('#wGal');
    const tabs = newtab.locator('#gal [role=tab]');
    await expect(tabs).not.toHaveCount(0);
    for (const tab of await tabs.all()) {
      await tab.click();
      await expect(newtab.locator('#gal h3')).toHaveText((await tab.locator('.nw-el').textContent())!);
      for (const k of ['Tinted', 'Photo', 'Pattern', 'Card']) await newtab.locator('#gal .gal-ctl label', { hasText: k }).first().click();
      await expect(newtab.locator('#gal .gal-fig').first()).toBeVisible();
    }
    expect(errs).toEqual([]);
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

/** A 1600 x 1000 test photo: a sky over a bright band, drawn in the page. */
async function photoFile(page: import('@playwright/test').Page, top: string, bottom: string, name = 'photo.png') {
  const data = await page.evaluate(([a, b]) => {
    const c = Object.assign(document.createElement('canvas'), { width: 1600, height: 1000 });
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, 1000);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    x.fillStyle = g;
    x.fillRect(0, 0, 1600, 1000);
    return c.toDataURL('image/png').split(',')[1];
  }, [top, bottom]);
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}
const photoVar = (page: import('@playwright/test').Page) => page.evaluate(() => document.getElementById('stage')!.style.getPropertyValue('--photo'));
const lib = (page: import('@playwright/test').Page) => page.evaluate(() => JSON.parse(localStorage.getItem('nx-photo') || '[]') as { id: string; tiny?: string; lum: number; shade?: boolean }[]);

test.describe('wallpaper', () => {
  test('a photo is shrunk, kept on this device and painted from its color and blurred copy first', async ({ newtab }) => {
    await seed(newtab, { settings: { theme: 'glass' } });
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await newtab.click('label[for="bgKind-p"]');
    await newtab.setInputFiles('#photoInput', await photoFile(newtab, '#0b1d3a', '#f4d9a0'));
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
    await expect.poll(() => photoVar(newtab)).toMatch(/^url\("blob:/);
    const [m] = await lib(newtab);
    expect(m.tiny).toMatch(/^data:image\/webp;base64,/);
    expect(m.tiny!.length).toBeLessThan(1500);
    await newtab.reload();
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
    // The first frame already has the blurred copy, before the photo is read from disk.
    expect(await newtab.evaluate(() => document.getElementById('wall')!.style.getPropertyValue('--photo-tiny'))).toContain('data:image/webp');
    await expect.poll(() => photoVar(newtab)).toMatch(/^url\("blob:/);
  });

  test('the photo from before 0.7 becomes photo 1 and is measured again', async ({ newtab }) => {
    const file = await photoFile(newtab, '#202020', '#e0e0e0');
    await newtab.evaluate(async (b64) => {
      const blob = await (await fetch('data:image/png;base64,' + b64)).blob();
      await new Promise<void>((done) => {
        const req = indexedDB.open('nexchrome', 1);
        req.onupgradeneeded = () => req.result.createObjectStore('photo');
        req.onsuccess = () => {
          const tx = req.result.transaction('photo', 'readwrite');
          tx.objectStore('photo').put(blob, 'current');
          tx.oncomplete = () => done();
        };
      });
      localStorage.setItem('nx-photo', JSON.stringify({ avg: '#808080', hue: null, lum: 0.5 }));
    }, file.buffer.toString('base64'));
    await seed(newtab, { settings: { theme: 'glass', bg: 'photo' } });
    await newtab.reload();
    await expect.poll(() => photoVar(newtab)).toMatch(/^url\("blob:/);
    await expect.poll(async () => (await lib(newtab))[0]?.tiny ?? '').toMatch(/^data:image/);
    expect((await lib(newtab))[0].id).toBe('current');
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await expect(newtab.locator('#wpLib .wp-th')).toHaveCount(1);
  });

  test('up to 12 photos: choose, change every tab, and remove', async ({ newtab, context, extId }) => {
    await seed(newtab, { settings: { theme: 'glass' } });
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await newtab.click('label[for="bgKind-p"]');
    await newtab.setInputFiles('#photoInput', [await photoFile(newtab, '#102040', '#204080', 'a.png'), await photoFile(newtab, '#f0e0c0', '#ffffff', 'b.png')]);
    await expect(newtab.locator('#wpLib .wp-th')).toHaveCount(2);
    await expect(newtab.locator('#photoNote')).toHaveText(/2 of 12 photos/);
    // The last photo added is on screen; picking the first syncs its number.
    await expect(newtab.locator('#wp-1')).toBeChecked();
    await newtab.click('label[for="wp-0"]');
    await expect.poll(() => newtab.evaluate(async () => ((await chrome.storage.sync.get('settings')).settings as { wpPick: number }).wpPick)).toBe(0);
    // A dark photo gives light text, a bright one dark text, measured in the middle.
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    await newtab.click('label[for="wp-1"]');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'light');
    // Every tab: two new tabs show different photos.
    await newtab.click('label[for="set-wpRotate-tab"]');
    await newtab.waitForTimeout(400);
    const ids: string[] = [];
    for (let i = 0; i < 2; i++) {
      const p = await context.newPage();
      await p.goto(`chrome-extension://${extId}/newtab.html`);
      await expect.poll(() => photoVar(p)).toMatch(/^url\("blob:/);
      ids.push(await p.evaluate(() => document.getElementById('stage')!.dataset.scheme!));
      await p.close();
    }
    expect(new Set(ids).size).toBe(2);
    // Remove the chosen photo with its ✕.
    await newtab.bringToFront();
    await go(newtab, 'bg');
    await newtab.click('label[for="wp-1"]');
    await newtab.click('[aria-label="Remove photo 2"]');
    await expect(newtab.locator('#wpLib .wp-th')).toHaveCount(1);
    await expect(newtab.locator('#wpRotateBox')).toBeHidden();
  });

  test('fit, focus point and blur set the wallpaper, and sync', async ({ newtab }) => {
    await seed(newtab, { settings: { theme: 'glass' } });
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await newtab.click('label[for="bgKind-p"]');
    await newtab.setInputFiles('#photoInput', await photoFile(newtab, '#335577', '#99aacc'));
    await expect(newtab.locator('#wpFocusBox')).toBeVisible();
    await newtab.locator('#wpFocus').click({ position: { x: 10, y: 10 } });
    await newtab.locator('#wpFocus').press('Shift+ArrowRight');
    await newtab.locator('#wpFocus').press('ArrowDown');
    const wall = newtab.locator('#wall');
    await expect.poll(() => wall.evaluate((w) => w.style.getPropertyValue('--wp-x'))).toMatch(/^1\d%$/);
    await expect(newtab.locator('#wpFocus')).toHaveAttribute('aria-valuetext', 'Top left');
    await newtab.locator('#wpBlur').fill('8');
    await expect(wall).toHaveAttribute('data-blur', '');
    expect(await wall.evaluate((w) => getComputedStyle(w).filter)).toBe('blur(8px)');
    await newtab.click('label[for="set-wpFit-fit"]');
    await expect(newtab.locator('#wpFocusBox')).toBeHidden();
    expect(await wall.evaluate((w) => w.style.getPropertyValue('--wp-size'))).toBe('contain');
    await expect.poll(() => newtab.evaluate(async () => {
      const s = (await chrome.storage.sync.get('settings')).settings as { wpFit: string; wpBlur: number; wpX: number };
      return [s.wpFit, s.wpBlur, s.wpX > 0 && s.wpX < 30];
    })).toEqual(['fit', 8, true]);
  });

  test('with none of your own photos, Photo shows a ready-made one', async ({ newtab }) => {
    await seed(newtab, { settings: { theme: 'glass', bg: 'photo', wpPick: 3 } });
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
    await expect.poll(() => photoVar(newtab)).toMatch(/^url\("data:image\/svg\+xml,/);
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await expect(newtab.locator('#wpre-dusk')).toBeChecked();
    await expect(newtab.locator('#wpLib [aria-label="Add a photo"]')).toBeVisible();
    // Northern night is dark, so text turns light with Auto, and its measured details are kept for the next tab.
    await newtab.click('label[for="wpre-aurora"]');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-scheme', 'dark');
    await expect.poll(() => newtab.evaluate(() => JSON.parse(localStorage.getItem('nx-pre') || '{}').aurora?.tiny ?? '')).toMatch(/^data:image\/webp/);
    await expect.poll(() => newtab.evaluate(async () => ((await chrome.storage.sync.get('settings')).settings as { wpPre: string }).wpPre)).toBe('aurora');
    await expect(newtab.locator('#wpRotateBox')).toBeHidden();
    // Adding your own photo switches to it.
    await newtab.setInputFiles('#photoInput', await photoFile(newtab, '#f0e0c0', '#ffffff'));
    await expect(newtab.locator('#wp-0')).toBeChecked();
    await expect(newtab.locator('#wpre-aurora')).not.toBeChecked();
    await expect.poll(() => photoVar(newtab)).toMatch(/^url\("blob:/);
  });

  test('Minimal says Glass has photos, and choosing one switches to Glass', async ({ newtab }) => {
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await expect(newtab.locator('#wpMinimal')).toBeVisible();
    const chooser = newtab.waitForEvent('filechooser');
    await newtab.click('#wpMinimal');
    await (await chooser).setFiles(await photoFile(newtab, '#224466', '#88aadd'));
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
  });

  test('the daily photo is off until chosen, then downloads once a day with its credit', async ({ newtab, context }) => {
    const asked: string[] = [];
    const img = await photoFile(newtab, '#0a2a1a', '#5a8a6a');
    await context.route(/wikimedia\.org/, (route) => {
      const url = route.request().url();
      asked.push(url);
      if (url.includes('action=expandtemplates')) return route.fulfill({ json: { expandtemplates: { wikitext: 'Green Hills.jpg' } } });
      if (url.includes('action=query')) {
        // Commons serves thumbnails from thumb.wikimedia.org since 2026; 0.14 only took upload.wikimedia.org, so its photo never loaded.
        const title = new URL(url).searchParams.get('titles')!;
        return route.fulfill({ json: { query: { pages: [{ title, imageinfo: [{
          thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Green.jpg/1920px-Green.jpg?utm_source=commons.wikimedia.org', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Green_Hills.jpg',
          extmetadata: { Artist: { value: '<a href="//x">Jo <b>Doe</b></a><img src=x onerror=alert(1)>' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, ObjectName: { value: title === 'File:Green Hills.jpg' ? 'Green hills' : 'From space' } },
        }] }] } } });
      }
      return route.fulfill({ contentType: 'image/png', body: img.buffer, headers: { 'access-control-allow-origin': '*' } });
    });
    await seed(newtab, { settings: { theme: 'glass' } });
    await newtab.click('#gear');
    await newtab.waitForTimeout(500);
    expect(asked).toEqual([]);
    await go(newtab, 'bg');
    await newtab.click('label[for="bgKind-p"]');
    await expect(newtab.locator('#daily')).toHaveValue('off');
    await newtab.selectOption('#daily', 'potd');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
    await expect(newtab.locator('#credit')).toHaveAttribute('aria-label', 'Photo credit: Green hills · by Jo Doe · CC BY-SA 4.0 · Wikimedia Commons');
    await expect(newtab.locator('#credit b')).toHaveText('Green hills');
    await expect(newtab.locator('#credit i')).toHaveText('by Jo Doe · CC BY-SA 4.0 · Wikimedia Commons');
    await expect(newtab.locator('#credit')).toHaveAttribute('href', 'https://commons.wikimedia.org/wiki/File:Green_Hills.jpg');
    await expect.poll(() => photoVar(newtab)).toMatch(/^url\("blob:/);
    expect(asked.length).toBe(3);
    expect(asked[0]).toContain('Potd%2F' + new Date().toISOString().slice(0, 10));
    // Cached for the day: a new tab asks nothing.
    await newtab.reload();
    await expect.poll(() => photoVar(newtab)).toMatch(/^url\("blob:/);
    // The credit is a small camera beside the gear. Its text shows on hover and on keyboard focus.
    await expect(newtab.locator('#credit')).toBeVisible();
    await expect(newtab.locator('#credit span')).toBeHidden();
    await newtab.hover('#credit');
    await expect(newtab.locator('#credit span')).toBeVisible();
    await expect(newtab.locator('#credit span')).toHaveCSS('opacity', '1');
    await newtab.mouse.move(300, 300);
    await expect(newtab.locator('#credit span')).toBeHidden();
    await newtab.locator('#credit').focus();
    await newtab.keyboard.press('Shift+Tab');
    await newtab.keyboard.press('Tab');
    await expect(newtab.locator('#credit span')).toBeVisible();
    await newtab.locator('#credit').blur();
    expect(asked.length).toBe(3);
    expect(new URL(asked[1]).searchParams.get('iiurlwidth')).toBe('1920');
    expect(asked[2]).toContain('https://thumb.wikimedia.org/');
    // A category instead: one photo from its picked list each day, in two requests.
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await expect(newtab.locator('#daily')).toHaveValue('potd');
    await newtab.selectOption('#daily', 'space');
    await expect(newtab.locator('#credit b')).toHaveText('From space');
    expect(asked.length).toBe(5);
    expect(new URL(asked[3]).searchParams.get('titles')).toMatch(/^File:.+\.jpg$/);
    await expect.poll(() => newtab.evaluate(async () => ((await chrome.storage.sync.get('settings')).settings as { potd: boolean; daily: string }))).toMatchObject({ potd: true, daily: 'space' });
    expect(await newtab.evaluate(() => JSON.parse(localStorage.getItem('nx-potd')!).cat)).toBe('space');
    // Off again: the credit goes, and nothing more is asked.
    await newtab.selectOption('#daily', 'off');
    await expect(newtab.locator('#credit')).toHaveCount(0);
    await newtab.reload();
    await newtab.waitForTimeout(400);
    expect(asked.length).toBe(5);
  });

  test('free photos: a notice first, then browse by category, use a photo, More from Wikimedia and search', async ({ newtab, context }) => {
    const asked: URL[] = [];
    const img = await photoFile(newtab, '#123456', '#abcdef');
    let offline = false;
    const pg = (title: string, w = 4000, h = 2500, index = 1) => ({ title: 'File:' + title, index, imageinfo: [{
      width: w, height: h, thumburl: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/' + encodeURIComponent(title), descriptionurl: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(title),
      extmetadata: { ObjectName: { value: title.replace(/\.\w+$/, '') }, Artist: { value: 'Jo Doe' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, Restrictions: { value: '' } },
    }] });
    let first = '';
    await context.route(/wikimedia\.org/, (route) => {
      const url = new URL(route.request().url()), q = url.searchParams;
      asked.push(url);
      if (offline) return route.abort();
      if (url.hostname !== 'commons.wikimedia.org') return route.fulfill({ contentType: 'image/png', body: img.buffer, headers: { 'access-control-allow-origin': '*' } });
      if (q.get('generator') === 'search') {
        const s = q.get('gsrsearch')!;
        // More from Wikimedia: one photo already shown, two new ones and a panorama that is too wide. Search: one match, or none.
        if (q.get('gsrsort') === 'random') return route.fulfill({ json: { query: { pages: [pg(first, 4000, 2500, 1), pg('More one.jpg', 4000, 2500, 2), pg('More two.jpg', 5000, 3000, 3), pg('Panorama.jpg', 9000, 1600, 4)] } } });
        return route.fulfill({ json: s.includes('beach') ? { query: { pages: [pg('Beach at dawn.jpg')] } } : { batchcomplete: true } });
      }
      const titles = q.get('titles')!.split('|').map((t) => t.slice(5));
      first ||= titles[0];
      return route.fulfill({ json: { query: { pages: titles.map((t) => pg(t)).reverse() } } });
    });
    const tiles = newtab.locator('#pbGrid .pb-th:not(.pb-more)'), say = newtab.locator('#pbSay');
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await newtab.locator('[data-browse]:visible').click();
    // The first time, nothing is asked of Wikimedia until Continue.
    await expect(newtab.locator('#pbAsk')).toBeVisible();
    await expect(newtab.locator('#pbAsk')).toContainText('Wikimedia sees your IP address');
    await newtab.waitForTimeout(400);
    expect(asked).toHaveLength(0);
    await newtab.click('#pbYes');
    await expect(tiles).toHaveCount(24);
    await expect(newtab.locator('#pbList [role="tab"]')).toHaveText(['Nature', 'City', 'Animals', 'Travel', 'Food', 'Sports', 'Technology', 'Space', 'Flowers', 'Architecture', 'Art', 'Night']);
    await expect(newtab.locator('#pbList [aria-selected="true"]')).toHaveText('Nature');
    // One request lists the category, in the picked order, then only thumbnails load.
    expect(asked[0].searchParams.get('iiurlwidth')).toBe('330');
    await expect(tiles.first()).toHaveAttribute('title', first.replace(/\.\w+$/, ''));
    await expect.poll(() => asked.filter((u) => u.hostname === 'thumb.wikimedia.org').length).toBeGreaterThan(0);
    expect(asked.filter((u) => u.hostname === 'commons.wikimedia.org')).toHaveLength(1);
    expect(await tiles.first().locator('img').evaluate((i: HTMLImageElement) => [i.crossOrigin, i.referrerPolicy])).toEqual(['anonymous', 'no-referrer']);
    // Pick one: its credit shows, and Use this photo saves it and makes it the background.
    await tiles.nth(1).click();
    await expect(newtab.locator('#pbBy')).toHaveText('by Jo Doe · CC BY-SA 4.0 · 4000 × 2500');
    await expect(newtab.locator('#pbLink')).toHaveAttribute('href', /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    await newtab.click('#pbUse');
    await expect(say).toHaveText('Added to your photos. It is the background now.');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
    await expect.poll(() => photoVar(newtab)).toMatch(/^url\("blob:/);
    await expect(tiles.nth(1)).toHaveAttribute('data-in', '');
    await expect(newtab.locator('#pbRoom')).toHaveText('1 of 12 places in your photos used.');
    const saved = await newtab.evaluate(() => JSON.parse(localStorage.getItem('nx-photo')!) as { credit: { title: string; by: string; license: string; url: string } }[]);
    expect(saved).toHaveLength(1);
    expect(saved[0].credit).toMatchObject({ by: 'Jo Doe', license: 'CC BY-SA 4.0' });
    expect(saved[0].credit.url).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    // The same photo again is not downloaded twice.
    await expect(newtab.locator('#pbUse')).toHaveText('Show this photo');
    const before = asked.length;
    await newtab.click('#pbUse');
    await expect(say).toHaveText('This photo is already in your photos. It is the background now.');
    expect(asked.length).toBe(before);
    // More from Wikimedia adds only photos that are new, wide enough and not too wide.
    await newtab.click('.pb-more');
    await expect(say).toHaveText('2 more photos added below.');
    await expect(tiles).toHaveCount(26);
    expect(asked.find((u) => u.searchParams.get('gsrsort') === 'random')!.searchParams.get('gsrsearch')).toContain('incategory:"Featured pictures of landscapes|');
    // Search looks through featured photos only.
    await newtab.fill('#pbQ', 'beach');
    await newtab.press('#pbQ', 'Enter');
    await expect(tiles).toHaveCount(1);
    await expect(newtab.locator('.pb-more')).toHaveCount(0);
    await expect(newtab.locator('#pbList [aria-selected="true"]')).toHaveCount(0);
    expect(asked.find((u) => u.searchParams.get('gsrsearch')?.includes('beach'))!.searchParams.get('gsrsearch')).toBe('haswbstatement:P6731=Q63348049 beach filetype:bitmap filemime:image/jpeg filew:>2559 fileh:>1439');
    await newtab.fill('#pbQ', 'qqzz');
    await newtab.press('#pbQ', 'Enter');
    await expect(say).toHaveText('No featured photos match that. Try another word.');
    // Offline: a plain message and Try again.
    offline = true;
    await newtab.click('#pbList [role="tab"]:has-text("City")');
    await expect(say).toHaveText('Wikimedia Commons could not be reached. Check your connection, then try again.');
    offline = false;
    await newtab.click('#pbGrid button:has-text("Try again")');
    await expect(tiles).toHaveCount(24);
    // Arrow keys move through the grid, and Escape closes the browser.
    await tiles.first().focus();
    await newtab.keyboard.press('ArrowRight');
    expect(await newtab.evaluate(() => [...document.querySelectorAll('#pbGrid .pb-th')].indexOf(document.activeElement!))).toBe(1);
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#pb')).toBeHidden();
    // The saved photo is in Your photos with its credit, and the corner shows it too.
    await expect(newtab.locator('#credit i')).toHaveText('by Jo Doe · CC BY-SA 4.0 · Wikimedia Commons');
    await newtab.click('#gear');
    await expect(newtab.locator('#wpLib .wp-th')).toHaveCount(1);
    await expect(newtab.locator('#wpCredit a')).toHaveText(/ · by Jo Doe · CC BY-SA 4\.0 · Wikimedia Commons$/);
    await expect(newtab.locator('#photoNote')).toHaveText(/1 of 12 photos/);
    // Opened again, there is no notice. Live results are kept for a week, so Nature shows its two without asking for them again.
    await newtab.reload();
    asked.length = 0;
    await newtab.click('#gear');
    await go(newtab, 'bg');
    await newtab.locator('[data-browse]:visible').click();
    await expect(newtab.locator('#pbAsk')).toBeHidden();
    await expect(tiles).toHaveCount(26);
    await expect(tiles.nth(1)).toHaveAttribute('data-in', '');
    expect(asked.filter((u) => u.hostname === 'commons.wikimedia.org')).toHaveLength(1);
    expect(asked.some((u) => u.searchParams.has('gsrsearch'))).toBe(false);
  });
});

test('a backup file exports and imports settings, bookmarks and widgets', async ({ newtab }) => {
  await seed(newtab, {
    settings: { theme: 'glass', bmShape: 'pill' },
    set0: { name: 'Home', items: [bm('A', 'https://a.example.com')] },
    wl: ['y1'],
    w_y1: { id: 'y1', type: 'year', fx: 1, fy: 1, w: 240, h: 130, d: {} },
  });
  await expect(newtab.locator('.nw-slot')).toHaveCount(1);
  await newtab.click('#gear');
  await go(newtab, 'more');
  const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
  const file = await download.path();
  await newtab.click('#reset');
  await newtab.evaluate(() => chrome.storage.sync.clear());
  await newtab.reload();
  await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'minimal');
  await newtab.click('#gear');
  await go(newtab, 'more');
  await newtab.setInputFiles('#backupInput', file);
  await expect(newtab.locator('#backupNote')).toHaveText('Imported your settings, bookmarks and widgets.');
  await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
  await expect(newtab.locator('.tile-name')).toHaveText(['A']);
  await expect(newtab.locator('.nw-slot')).toHaveCount(1);
});

test('a backup file carries your photos only with Include photos', async ({ newtab }) => {
  await seed(newtab, { settings: { theme: 'glass' } });
  await newtab.click('#gear');
  await go(newtab, 'bg');
  await newtab.click('label[for="bgKind-p"]');
  await newtab.setInputFiles('#photoInput', await photoFile(newtab, '#443322', '#ccbbaa'));
  await expect(newtab.locator('#wpLib .wp-th')).toHaveCount(1);
  const save = async () => {
    await go(newtab, 'more');
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
    return (await download.path())!;
  };
  const plain = await save();
  expect(JSON.parse(readFileSync(plain, 'utf8')).photos).toBeUndefined();
  await newtab.click('label[for="backupPhotos"]');
  const withPhotos = await save();
  expect(JSON.parse(readFileSync(withPhotos, 'utf8')).photos[0]).toMatch(/^data:image\/webp;base64,/);
  // Remove the photo, then bring it back from the file.
  await go(newtab, 'bg');
  await newtab.click('[aria-label="Remove photo 1"]');
  await expect(newtab.locator('#wpLib .wp-th')).toHaveCount(0);
  await go(newtab, 'more');
  await newtab.setInputFiles('#backupInput', withPhotos);
  await expect(newtab.locator('#backupNote')).toHaveText('Imported your settings, bookmarks, widgets and 1 photo.');
  await expect.poll(() => photoVar(newtab)).toMatch(/^url\("blob:/);
});

test('the welcome message greets by name and can be turned off', async ({ newtab }) => {
  await expect(newtab.locator('#greet')).toHaveText(/^Good (morning|afternoon|evening|night)$/);
  await newtab.click('#gear');
  await go(newtab, 'greet');
  await newtab.fill('#greetName', 'Rahat');
  await expect(newtab.locator('#greet')).toHaveText(/^Good (morning|afternoon|evening|night), Rahat$/);
  await newtab.waitForTimeout(400);
  await newtab.reload();
  await expect(newtab.locator('#greet')).toHaveText(/, Rahat$/);
  await newtab.click('#gear');
  await newtab.click('#opGreet');
  await expect(newtab.locator('#greet')).toBeHidden();
});

test('the welcome message size slider makes the text larger or smaller', async ({ newtab }) => {
  const size = () => newtab.locator('#greet').evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  const normal = await size();
  await newtab.click('#gear');
  await go(newtab, 'greet');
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
  await go(newtab, 'greet');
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
  await go(newtab, 'greet');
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
  await go(newtab, 'layout');
  await newtab.click('label[for="set-pageSize-normal"]');
  expect(await width()).toBeCloseTo(640, 0);
  await newtab.click('label[for="set-pageSize-xwide"]');
  expect(await width()).toBeCloseTo(960, 0);
  // On a narrow window the bigger column still fits.
  await newtab.setViewportSize({ width: 700, height: 800 });
  expect(await width()).toBeLessThanOrEqual(700 - 32 + 1);
});

test('settings open on a home list, each row opens its screen, and Back and Escape step back', async ({ newtab }) => {
  await newtab.click('#gear');
  await expect(newtab.locator('#pane-home')).toBeVisible();
  await expect(newtab.locator('#setTitle')).toHaveText('Settings');
  await expect(newtab.locator('.go-b')).toHaveCount(10);
  // Each row says what is set there.
  await expect(newtab.locator('#sum-search')).toHaveText('Opens links in the same tab');
  await expect(newtab.locator('#sum-bookmarks')).toHaveText('Rounded · Medium · 6 per row');
  await expect(newtab.locator('#sum-dock')).toHaveText('Off');
  await newtab.click('#go-bookmarks');
  await expect(newtab.locator('#setTitle')).toHaveText('Bookmarks');
  await expect(newtab.locator('#pane-bookmarks')).toBeVisible();
  await expect(newtab.locator('#pane-home')).toBeHidden();
  await expect(newtab.locator('#setFind')).toBeHidden();
  await expect(newtab.locator('#setBack')).toBeFocused();
  await newtab.click('label[for="set-bmShape-circle"]');
  // Back returns to the list, with the row it came from in focus and its words up to date.
  await newtab.click('#setBack');
  await expect(newtab.locator('#pane-home')).toBeVisible();
  await expect(newtab.locator('#go-bookmarks')).toBeFocused();
  await expect(newtab.locator('#sum-bookmarks')).toHaveText('Circle · Medium · 6 per row');
  // Escape steps back to the list first, then closes the panel.
  await newtab.click('#go-layout');
  await newtab.keyboard.press('Escape');
  await expect(newtab.locator('#pane-home')).toBeVisible();
  await expect(newtab.locator('#panel')).toHaveClass(/open/);
  await newtab.keyboard.press('Escape');
  await expect(newtab.locator('#panel')).not.toHaveClass(/open/);
  // The panel reopens where it was left in this tab, and on the list in a new one.
  await newtab.click('#gear');
  await newtab.click('#go-more');
  await newtab.click('#closePanel');
  await newtab.click('#gear');
  await expect(newtab.locator('#pane-more')).toBeVisible();
  await newtab.reload();
  await newtab.click('#gear');
  await expect(newtab.locator('#pane-home')).toBeVisible();
});

test('a part is switched on and off from its row or from the top of its screen', async ({ newtab }) => {
  await newtab.click('#gear');
  await newtab.click('#opSearch');
  await expect(newtab.locator('#q')).toBeHidden();
  await expect(newtab.locator('#sum-search')).toHaveText('Off');
  await newtab.click('#go-search');
  await expect(newtab.locator('#pane-search')).toHaveAttribute('data-off', '');
  await expect(newtab.locator('#setOn')).not.toBeChecked();
  await newtab.click('#setOn');
  await expect(newtab.locator('#q')).toBeVisible();
  await expect(newtab.locator('#pane-search')).not.toHaveAttribute('data-off', '');
  // A screen with nothing to switch off has no switch.
  await go(newtab, 'layout');
  await expect(newtab.locator('#setOn')).toBeHidden();
});

test('Reset this page puts one screen back and Undo returns it, as does Reset all settings', async ({ newtab }) => {
  await seed(newtab, { settings: { bmShape: 'circle', bmSize: 'l', pageSize: 'wide' } });
  await newtab.click('#gear');
  await go(newtab, 'bookmarks');
  await newtab.click('#pane-bookmarks [data-reset]');
  await expect(newtab.locator('#tiles')).toHaveAttribute('data-shape', 'squircle');
  await expect(newtab.locator('#setUndo')).toContainText('Bookmarks is back to how it started.');
  // Only that screen's settings went back.
  await expect(newtab.locator('#stage')).toHaveAttribute('data-page-size', 'wide');
  await newtab.click('#setUndoBtn');
  await expect(newtab.locator('#tiles')).toHaveAttribute('data-shape', 'circle');
  await expect(newtab.locator('#setUndo')).toBeHidden();
  await go(newtab, 'more');
  await newtab.click('#reset');
  await expect(newtab.locator('#tiles')).toHaveAttribute('data-shape', 'squircle');
  await expect(newtab.locator('#stage')).not.toHaveAttribute('data-page-size', 'wide');
  await newtab.click('#setUndoBtn');
  await expect(newtab.locator('#tiles')).toHaveAttribute('data-shape', 'circle');
  await expect(newtab.locator('#stage')).toHaveAttribute('data-page-size', 'wide');
});

test('bookmarks can be extra large and set to 4, 5 or 6 columns', async ({ newtab }) => {
  const items = ['A', 'B', 'C', 'D', 'E', 'F'].map((n) => bm(n, `https://${n.toLowerCase()}.example.com`));
  await seed(newtab, { set0: { name: 'Home', items } });
  await newtab.click('#gear');
  await go(newtab, 'bookmarks');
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

test('a site in the list offers its ready-made icon, with the site\'s color', async ({ newtab }) => {
  await seed(newtab, { set0: { name: 'Home', items: [bm('Alpha', 'https://alpha.example.com'), bm('GitHub', 'https://github.com')] } });
  // A site that is not in the list gets no offer.
  await newtab.locator('.tile-wrap').first().hover();
  await newtab.getByRole('button', { name: 'Edit Alpha' }).click();
  await expect(newtab.locator('#bmIconPick')).toBeVisible();
  await expect(newtab.locator('#bmIconLib')).toBeHidden();
  // Typing an address from the list brings the offer, and leaving that address takes it away.
  await newtab.fill('#bmUrl', 'www.youtube.com');
  await expect(newtab.locator('#bmIconLib')).toBeVisible();
  await newtab.fill('#bmUrl', 'alpha.example.com');
  await expect(newtab.locator('#bmIconLib')).toBeHidden();
  await newtab.click('#bmCancel');
  await newtab.locator('.tile-wrap').nth(1).hover();
  await newtab.getByRole('button', { name: 'Edit GitHub' }).click();
  await expect(newtab.locator('#bmIconLib')).toHaveText('Ready-made icon');
  // The row of icon buttons stays inside the dialog.
  const row = (await newtab.locator('.icon-row').boundingBox())!;
  const lib = (await newtab.locator('#bmIconLib').boundingBox())!;
  expect(lib.x + lib.width).toBeLessThanOrEqual(row.x + row.width + 0.5);
  await newtab.click('#bmIconLib');
  await expect(newtab.locator('#bmIconPrev .prev-si')).toBeVisible();
  await expect(newtab.locator('#bmIconPrev')).toHaveCSS('background-color', 'rgb(24, 23, 23)');
  await expect(newtab.locator('#bmIconLib')).toBeHidden();
  await expect(newtab.locator('#bmIconClear')).toBeVisible();
  await newtab.click('#bmSave');
  const icon = newtab.locator('.tile-wrap').nth(1).locator('.tile-icon');
  await expect(icon.locator('.tile-si')).toBeVisible();
  await expect(icon).toHaveCSS('background-color', 'rgb(24, 23, 23)');
  await expect(icon.locator('.tile-si')).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  expect(await icon.locator('.tile-si').evaluate((el) => getComputedStyle(el).maskImage)).toContain('sites/github.svg');
  await expect(icon.locator('.tile-letter')).toBeHidden();
  await expect(icon.locator('.tile-fav:not(.tile-si)')).toHaveCount(0);
  await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('set0').then((r) => (r.set0 as { items: { si?: string; bg?: string }[] }).items[1]))).toMatchObject({ si: 'github', bg: '#181717' });
  // The drawing is a file of the extension, so it is there after a reload with nothing fetched from outside.
  await newtab.reload();
  await expect(icon.locator('.tile-si')).toBeVisible();
  expect(await newtab.evaluate(() => fetch('sites/github.svg').then((r) => r.ok))).toBe(true);
  // Use site icon goes back, and takes the site's color with it.
  await newtab.locator('.tile-wrap').nth(1).hover();
  await newtab.getByRole('button', { name: 'Edit GitHub' }).click();
  await expect(newtab.locator('#bmIconPrev .prev-si')).toBeVisible();
  await newtab.click('#bmIconClear');
  await expect(newtab.locator('#bmIconPrev .prev-si')).toHaveCount(0);
  await expect(newtab.locator('#bmIconLib')).toBeVisible();
  await newtab.click('#bmSave');
  await expect(icon.locator('.tile-si')).toHaveCount(0);
  await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('set0').then((r) => (r.set0 as { items: object[] }).items[1]))).toEqual({ name: 'GitHub', url: 'https://github.com' });
});

test('a ready-made icon whose file is gone shows the letter, and an upload wins over it', async ({ newtab }) => {
  await seed(newtab, { set0: { name: 'Home', items: [{ ...bm('Alpha', 'https://alpha.example.com'), si: 'nosuchicon' }, { ...bm('GitHub', 'https://github.com'), si: 'github', bg: '#181717' }, { ...bm('Logo', 'https://logo.example.com'), si: 'nosuchlogo.png' }] } });
  await newtab.reload();
  const first = newtab.locator('.tile-wrap').first().locator('.tile-icon');
  await expect(first.locator('.tile-si')).toHaveCount(0);
  await expect(first.locator('.tile-letter')).toBeVisible();
  // The same for a site's own logo, which is a picture file.
  const third = newtab.locator('.tile-wrap').nth(2).locator('.tile-icon');
  await expect(third.locator('.tile-own')).toHaveCount(0);
  await expect(third.locator('.tile-letter')).toBeVisible();
  await newtab.locator('.tile-wrap').nth(1).hover();
  await newtab.getByRole('button', { name: 'Edit GitHub' }).click();
  await newtab.setInputFiles('#bmIconFile', { name: 'red.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#e33"/></svg>') });
  await expect(newtab.locator('#bmIconPrev img')).toBeVisible();
  await expect(newtab.locator('#bmIconLib')).toBeHidden();
  await newtab.click('#bmSave');
  const second = newtab.locator('.tile-wrap').nth(1);
  await expect(second.locator('.tile-own')).toHaveCount(1);
  await expect(second.locator('.tile-si')).toHaveCount(0);
  await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('set0').then((r) => (r.set0 as { items: { si?: string }[] }).items[1].si))).toBeUndefined();
});

test('popular sites: search the list and add a site with one press, from the Add bookmark form', async ({ newtab }) => {
  await seed(newtab, { set0: { name: 'Home', items: [bm('GitHub', 'https://github.com')] } });
  // Editing a bookmark does not offer the list; adding one does.
  await newtab.locator('.tile-wrap').hover();
  await newtab.getByRole('button', { name: 'Edit GitHub' }).click();
  await expect(newtab.locator('#bmPop')).toBeHidden();
  await newtab.click('#bmCancel');
  await newtab.click('#addBtn');
  await newtab.click('#bmPop');
  await expect(newtab.locator('#editor')).not.toHaveAttribute('open', '');
  const sp = newtab.locator('.sp');
  await expect(sp).toBeVisible();
  await expect(newtab.locator('#spQ')).toBeFocused();
  await expect(newtab.locator('#spList .pb-item')).toHaveCount(14);
  await expect(newtab.locator('#spList [aria-selected="true"]')).toHaveText('Everyday');
  await expect(newtab.locator('#spRoom')).toHaveText('1 of 12 on this page.');
  // A group shows its sites. One that is on the page already is ticked and cannot be pressed.
  await newtab.locator('#spList .pb-item', { hasText: 'Developer' }).click();
  const gh = newtab.locator('.sp-site[title="github.com"]');
  await expect(gh).toHaveAttribute('aria-pressed', 'true');
  await expect(gh).toBeDisabled();
  await expect(newtab.locator('.sp-site[title="verpex.com"]')).toBeVisible();
  // Search looks through every group, by name or address.
  await newtab.fill('#spQ', 'pagespeed');
  await expect(newtab.locator('#spSay')).toHaveText('1 of 242 sites');
  await expect(newtab.locator('#spList [aria-selected="true"]')).toHaveCount(0);
  const ps = newtab.locator('.sp-site');
  await expect(ps).toHaveText('PageSpeed Insights');
  await expect(ps.locator('.sp-ic')).toHaveCSS('background-color', 'rgb(66, 133, 244)');
  expect(await ps.locator('.sp-ic i').evaluate((el) => getComputedStyle(el).maskImage)).toContain('sites/pagespeedinsights.svg');
  await ps.click();
  await expect(newtab.locator('#spSay')).toHaveText('PageSpeed Insights added.');
  await expect(newtab.locator('.sp-site')).toHaveAttribute('aria-pressed', 'true');
  await expect(newtab.locator('.sp-site')).toBeFocused();
  await expect(newtab.locator('#spRoom')).toHaveText('2 of 12 on this page.');
  // A site added here can be taken back here.
  await newtab.locator('.sp-site').click();
  await expect(newtab.locator('#spSay')).toHaveText('PageSpeed Insights removed.');
  await newtab.locator('.sp-site').click();
  // A site with no ready icon is in the list too, and is added as a plain bookmark.
  for (const [q, name] of [['tinypng', 'TinyPNG'], ['siteground.com', 'SiteGround'], ['verpex', 'Verpex']]) {
    await newtab.fill('#spQ', q);
    await expect(newtab.getByRole('button', { name, exact: true })).toBeVisible();
    await expect(newtab.locator('.sp-site')).toHaveCount(1);
    await expect(newtab.locator('.sp-site .sp-ic i')).toHaveCount(0);
  }
  await newtab.fill('#spQ', 'tinypng');
  await newtab.locator('.sp-site').click();
  await newtab.fill('#spQ', 'zzzz');
  await expect(newtab.locator('.sp-site')).toHaveCount(0);
  await expect(newtab.locator('#spSay')).toContainText('No site matches');
  // Escape clears the search, then closes.
  await newtab.keyboard.press('Escape');
  await expect(newtab.locator('#spQ')).toHaveValue('');
  await expect(sp).toBeVisible();
  await newtab.keyboard.press('Escape');
  await expect(sp).toBeHidden();
  await expect(newtab.locator('#tiles .tile-name')).toHaveText(['GitHub', 'PageSpeed Insights', 'TinyPNG']);
  const tile = newtab.locator('#tiles .tile-wrap').nth(1).locator('.tile-icon');
  await expect(tile).toHaveCSS('background-color', 'rgb(66, 133, 244)');
  await expect(tile.locator('.tile-si')).toBeVisible();
  await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('set0').then((r) => (r.set0 as { items: object[] }).items.slice(1)))).toEqual([
    { name: 'PageSpeed Insights', url: 'https://pagespeed.web.dev', si: 'pagespeedinsights', bg: '#4285f4' },
    { name: 'TinyPNG', url: 'https://tinypng.com' },
  ]);
});

test('popular sites: opens from Bookmarks in settings, and stops at 12 on a page', async ({ newtab }) => {
  const eleven = Array.from({ length: 11 }, (_, i) => bm('S' + i, `https://s${i}.example.com`));
  await seed(newtab, { set0: { name: 'Home', items: eleven } });
  await newtab.click('#gear');
  await go(newtab, 'bookmarks');
  await newtab.click('#bmSites');
  await expect(newtab.locator('.sp')).toBeVisible();
  await newtab.locator('.sp-site[title="google.com"]').click();
  await expect(newtab.locator('#spRoom')).toHaveText('12 of 12 on this page.');
  await newtab.locator('.sp-site[title="mail.google.com"]').click();
  await expect(newtab.locator('#spSay')).toHaveText('This page has 12 bookmarks already. Remove one to add another.');
  await expect(newtab.locator('.sp-site[title="mail.google.com"]')).toHaveAttribute('aria-pressed', 'false');
  await newtab.click('#spDone');
  await expect(newtab.locator('.sp')).toBeHidden();
  await expect(newtab.locator('#gear')).toBeFocused();
  await expect(newtab.locator('#tiles .tile')).toHaveCount(12);
  await expect(newtab.locator('#tiles .tile').last()).toHaveAttribute('href', 'https://google.com');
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
    await add(newtab, 'Project links');
    await expect(newtab.locator('.nw-pchip[aria-selected="true"]')).toHaveText('My project');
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
    const w = all['w_' + (all.wl as string[])[0]] as { z: string; d: { order: string[] } };
    expect(w.z).toBe('l');
    expect(w.d.order).toHaveLength(1);
    expect((all['p_' + w.d.order[0]] as { links: unknown[] }).links).toHaveLength(2);
    await newtab.reload();
    await expect(newtab.locator('.pl-name')).toHaveText(['Repo', 'docs.example.com']);
  });

  test('the + chip adds a project and the arrow keys switch projects', async ({ newtab }) => {
    await seed(newtab, card(L(2)));
    await newtab.getByRole('button', { name: 'Edit links' }).click();
    await newtab.getByRole('button', { name: 'Add a project' }).click();
    await newtab.locator('.pl-pname').fill('Blog');
    await newtab.getByRole('button', { name: 'Done' }).click();
    await expect(newtab.locator('.nw .nw-pchip')).toHaveText(['Site', 'Blog']);
    await newtab.locator('.nw .nw-pchip[aria-selected="true"]').focus();
    await newtab.keyboard.press('ArrowLeft');
    await expect(newtab.locator('.nw .nw-pchip[aria-selected="true"]')).toHaveText('Site');
    await expect(newtab.locator('.nw .nw-pchip[aria-selected="true"]')).toBeFocused();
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

  test('Alt and an arrow key reorder links on the edit page', async ({ newtab }) => {
    await seed(newtab, card(L(3)));
    await newtab.getByRole('button', { name: 'Edit links' }).click();
    await newtab.locator('.pl-elink').first().focus();
    await newtab.keyboard.press('Alt+ArrowDown');
    await expect(newtab.locator('.pl-elink .nw-el')).toHaveText(['L1', 'L0', 'L2']);
    await expect(newtab.locator('.pl-elink').nth(1)).toBeFocused();
    await newtab.getByRole('button', { name: 'Remove L2' }).click();
    await expect(newtab.locator('.pl-elink .nw-el')).toHaveText(['L1', 'L0']);
    await expect(newtab.locator('.pl-name')).toHaveText(['L1', 'L0']);
  });

  test('delete a project and bring it back with Undo', async ({ newtab }) => {
    await seed(newtab, card(L(2)));
    await newtab.getByRole('button', { name: 'Edit links' }).click();
    await newtab.getByRole('button', { name: 'Delete project' }).click();
    await expect(newtab.locator('.nw .nw-pchip')).toHaveCount(0);
    await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('p_pa').then((r) => r.p_pa ?? null))).toBeNull();
    await newtab.getByRole('button', { name: 'Undo' }).click();
    await expect(newtab.locator('.nw .nw-pchip')).toHaveText(['Site']);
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

  test('icons and every size show the links, and Extra large shows the projects side by side', async ({ newtab }) => {
    await seed(newtab, card(L(5), { w_l1: { id: 'l1', type: 'links', z: 'x', v: 'icons', a: 'tl', gx: 0, gy: 0, d: { order: ['pa', 'pb'], cur: 0 } }, p_pb: { name: 'Blog', hue: 2, links: L(2) } }));
    await expect(newtab.locator('.nw .nw-tile')).toHaveCount(7);
    await expect(newtab.locator('.nw .nw-t')).toHaveText(['Site', 'Blog']);
  });

  test('the backup carries the projects inside the card', async ({ newtab }) => {
    await seed(newtab, card(L(2)));
    await expect(newtab.locator('.pl-link')).toHaveCount(2);
    await newtab.click('#gear');
    await go(newtab, 'more');
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
    const file = await download.path();
    const data = JSON.parse(await (await import('node:fs/promises')).readFile(file!, 'utf8'));
    expect(data.widgets[0].d.projects[0]).toMatchObject({ name: 'Site', links: L(2) });
    await newtab.evaluate(() => chrome.storage.sync.clear());
    await newtab.reload();
    await newtab.click('#gear');
    await go(newtab, 'more');
    await newtab.setInputFiles('#backupInput', file!);
    await expect(newtab.locator('.pl-name')).toHaveText(['L0', 'L1']);
  });
});

test('settings saved by the theme versions (0.2 to 0.4) still load, and old saved themes are cleared', async ({ newtab }) => {
  await seed(newtab, {
    settings: { theme: 'glass', bg: 'swirl', wall: '2', seed: '#e4572e', tone: 'black', split: true, bgD: 'nebula', wallD: '6' },
    themes: { list: [{ n: 'Work', t: { theme: 'glass' } }] },
  });
  await newtab.reload();
  await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
  await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'swirl');
  await expect(newtab.locator('#stage')).not.toHaveAttribute('data-tone', /.*/);
  await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('themes').then((r) => r.themes ?? null))).toBeNull();
  await newtab.click('#gear');
  await expect(newtab.locator('#presets')).toHaveCount(0);
});

test.describe('theme tab', () => {
  test('builds a Chrome theme from a preset that Chrome loads, and remembers the design', async ({ context, newtab }) => {
    const { execFileSync } = await import('node:child_process');
    const { mkdtempSync, readFileSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const path = await import('node:path');
    await newtab.click('#gear');
    await go(newtab, 'more');
    await newtab.click('#ctOpen');
    await go(newtab, 'theme');
    await newtab.locator('#ctPresets').getByText('Forest').click();
    await newtab.click('label[for="ct-mode-dark"]');
    await expect(newtab.locator('#ctDownload')).toHaveText(/Download theme \(\d+\.\d KB\)/);
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#ctDownload')]);
    expect(download.suggestedFilename()).toBe('nex-theme-forest-dark.zip');
    const dir = mkdtempSync(path.join(tmpdir(), 'nxtheme-'));
    execFileSync('python3', ['-I', '-c', 'import sys, zipfile; zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])', (await download.path())!, dir]);
    const m = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
    expect(m.name).toBe('Nex-Theme Forest Dark');
    expect(Object.keys(m.theme.colors)).toHaveLength(24);
    expect(Object.keys(m.theme.images)).toHaveLength(4);
    const cdp = await context.browser()!.newBrowserCDPSession();
    const r = (await cdp.send('Extensions.loadUnpacked' as never, { path: dir } as never)) as { id: string };
    expect(r.id).toMatch(/^[a-p]{32}$/);
    await expect.poll(() => newtab.evaluate(() => chrome.storage.sync.get('ctheme').then((x) => x.ctheme ?? null))).toMatchObject({ name: 'Forest', mode: 'dark', frame: 'grain' });
    await newtab.reload();
    await newtab.click('#gear');
    await go(newtab, 'theme');
    await expect(newtab.locator('#ctp-forest')).toBeChecked();
    await expect(newtab.locator('#ct-mode-dark')).toBeChecked();
  });

  test('match this page takes the page color, and hand-set colors show in the preview', async ({ newtab }) => {
    await newtab.click('#gear');
    await go(newtab, 'more');
    await newtab.click('#ctOpen');
    await go(newtab, 'theme');
    await newtab.click('#ctMatch');
    await expect(newtab.locator('#ctName')).toHaveValue('My Nex Tab');
    const accent = await newtab.evaluate(() => {
      const p = document.createElement('span');
      p.style.color = 'var(--accent)';
      document.getElementById('stage')!.append(p);
      return getComputedStyle(p).color;
    });
    const hex = '#' + accent.match(/\d+/g)!.slice(0, 3).map((v) => Number(v).toString(16).padStart(2, '0')).join('');
    await expect(newtab.locator('#ctSeedHex')).toHaveText(hex);
    await newtab.locator('.ct-keys summary').click();
    await newtab.locator('[data-ck="toolbar"]').fill('#ff0000');
    await expect(newtab.locator('.ct-bar')).toHaveCSS('background-color', 'rgb(255, 0, 0)');
    await newtab.click('[data-auto="toolbar"]');
    await expect(newtab.locator('.ct-bar')).not.toHaveCSS('background-color', 'rgb(255, 0, 0)');
  });

  test('the theme builder loads only when it opens from More, and Back returns', async ({ newtab }) => {
    await newtab.click('#gear');
    await expect(newtab.locator('#pane-theme')).toBeEmpty();
    await go(newtab, 'more');
    await newtab.click('#ctOpen');
    await expect(newtab.locator('#setTitle')).toHaveText('Theme builder');
    await expect(newtab.locator('#ctPresets input')).toHaveCount(12);
    await newtab.click('#setBack');
    await expect(newtab.locator('#pane-more')).toBeVisible();
  });
});

test.describe('dock', () => {
  const two = { name: 'Home', items: [bm('A', 'https://a.example.com'), bm('B', 'https://b.example.com', 'bb')] };

  test('is off until turned on, then takes a bookmark with Move to dock and syncs it', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('GitHub', 'https://github.com')] } });
    await expect(newtab.locator('#dockZone')).toHaveCount(0);
    await newtab.click('#gear');
    await go(newtab, 'dock');
    await expect(newtab.locator('#pane-dock')).toHaveAttribute('data-off', '');
    await newtab.click('#setOn');
    await expect(newtab.locator('#dockZone')).toBeVisible();
    await expect(newtab.locator('#dockHint')).toHaveText('Drag a bookmark here');
    await expect(newtab.locator('#pane-dock')).not.toHaveAttribute('data-off', '');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-dock', '');
    await newtab.keyboard.press('Escape');
    await newtab.keyboard.press('Escape');
    // The dock has no + of its own: bookmarks come from the grid.
    await expect(newtab.locator('#dockBox button')).toHaveCount(0);
    await newtab.locator('#tiles .tile-wrap').hover();
    await newtab.getByRole('button', { name: 'Edit GitHub' }).click();
    await newtab.selectOption('#bmPage', 'd');
    await expect(newtab.locator('#dockList .tile')).toHaveAttribute('href', 'https://github.com');
    await expect(newtab.locator('#tiles .tile')).toHaveCount(0);
    await newtab.waitForTimeout(400);
    const stored = await newtab.evaluate(() => chrome.storage.sync.get('dock'));
    expect((stored.dock as { items: { url: string }[] }).items[0].url).toBe('https://github.com');
    await newtab.reload();
    await expect(newtab.locator('#dockList .tile')).toHaveCount(1);
  });

  test('Move to carries a bookmark to the dock and back, from a bottom bar on one row', async ({ newtab }) => {
    await seed(newtab, { settings: { dock: true }, set0: two });
    await newtab.locator('#tiles .tile-wrap').first().hover();
    await newtab.locator('#tiles .tile-edit').first().click();
    // The bottom bar stays on one row inside the dialog, and Remove is an icon.
    const bar = await newtab.locator('.editor-actions').boundingBox();
    for (const id of ['bmRemove', 'bmPage', 'bmCancel', 'bmSave']) {
      const b = (await newtab.locator('#' + id).boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(bar!.x);
      expect(b.x + b.width).toBeLessThanOrEqual(bar!.x + bar!.width + 0.5);
      expect(b.height).toBeLessThanOrEqual(38.5);
    }
    await expect(newtab.getByRole('button', { name: 'Remove' })).toHaveText('');
    await expect(newtab.locator('#bmPage option')).toHaveText(['Move to', 'Dock']);
    await newtab.selectOption('#bmPage', 'd');
    await expect(newtab.locator('#dockList .tile-name')).toHaveText(['A']);
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['B']);
    await newtab.locator('#dockList .tile-wrap').first().hover();
    await newtab.locator('#dockList .tile-edit').first().click();
    await expect(newtab.locator('#bmPage option')).toHaveText(['Move to', 'Bookmarks']);
    await newtab.selectOption('#bmPage', { label: 'Bookmarks' });
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['B', 'A']);
    await expect(newtab.locator('#dockList .tile')).toHaveCount(0);
  });

  test('drag a bookmark from the grid onto the dock, and Alt with an arrow reorders the dock', async ({ newtab }) => {
    await seed(newtab, { settings: { dock: true }, set0: two, dock: { name: 'Dock', items: [bm('C', 'https://c.example.com')] } });
    await expect(newtab.locator('#dockList .tile')).toHaveCount(1);
    // Dropped at the edge of a tile it goes before it. The middle of a tile makes a folder (see Folders).
    await newtab.locator('#tiles .tile').first().dragTo(newtab.locator('#dockList .tile-wrap').first(), { targetPosition: { x: 2, y: 10 } });
    await expect(newtab.locator('#dockList .tile-name')).toHaveText(['A', 'C']);
    await expect(newtab.locator('#tiles .tile-name')).toHaveText(['B']);
    await newtab.locator('#dockList .tile').first().focus();
    await newtab.keyboard.press('Alt+ArrowRight');
    await expect(newtab.locator('#dockList .tile-name')).toHaveText(['C', 'A']);
    await expect(newtab.locator('#dockList .tile').nth(1)).toBeFocused();
  });

  test('with bookmarks off, number keys and shortcuts open dock icons', async ({ newtab }) => {
    await seed(newtab, { settings: { dock: true, bookmarks: false }, dock: two });
    await expect(newtab.locator('#dockList .tile-num')).toHaveCount(2);
    await newtab.fill('#q', 'bb');
    await newtab.press('#q', 'Enter');
    await expect(newtab).toHaveURL('https://b.example.com/');
    await newtab.goBack();
    await expect(newtab.locator('#dockList .tile')).toHaveCount(2);
    await newtab.locator('body').click({ position: { x: 5, y: 5 } });
    await newtab.keyboard.press('1');
    await expect(newtab).toHaveURL('https://a.example.com/');
  });

  test('size, shelf, shape and hide change the dock, and the backup carries it', async ({ newtab }) => {
    await seed(newtab, { settings: { dock: true, bmShape: 'pill' }, dock: two });
    await expect(newtab.locator('#dockList')).toHaveAttribute('data-shape', 'circle');
    await newtab.click('#gear');
    await go(newtab, 'dock');
    await newtab.click('label[for="set-dockSize-l"]');
    await newtab.click('label[for="set-dockShelf-bar"]');
    // The dock looks like the bookmarks until its own look is asked for; it then starts from the look it had.
    await expect(newtab.locator('#dockSame')).toBeChecked();
    await expect(newtab.locator('label[for="set-dockShape-square"]')).toBeHidden();
    await newtab.click('#dockSame');
    await expect(newtab.locator('#set-dockShape-circle')).toBeChecked();
    await newtab.click('label[for="set-dockShape-square"]');
    await newtab.click('label[for="dockHide"]');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-dock-size', 'l');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-dock-hide', '');
    await expect(newtab.locator('#dockBox')).toHaveAttribute('data-shelf', 'bar');
    await expect(newtab.locator('#dockList')).toHaveAttribute('data-shape', 'square');
    await go(newtab, 'more');
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
    const data = JSON.parse(readFileSync((await download.path())!, 'utf8'));
    expect(data.dock.map((b: { name: string }) => b.name)).toEqual(['A', 'B']);
  });

  test('Position Top moves the dock to the top edge, and the Top layout keeps the search bar below it', async ({ newtab }) => {
    await seed(newtab, { settings: { dock: true, layout: 'top' }, dock: two });
    const rect = (id: string) => newtab.locator(id).evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);
    expect((await rect('#dockBox')).y).toBeGreaterThan(500);
    await newtab.click('#gear');
    await go(newtab, 'dock');
    await newtab.click('label[for="set-dockPos-top"]');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-dock-pos', 'top');
    await newtab.keyboard.press('Escape');
    await newtab.waitForTimeout(400);
    const dock = await rect('#dockBox'), bar = await rect('#bar');
    expect(dock.y).toBeLessThan(20);
    expect(bar.y).toBeGreaterThan(dock.y + dock.height + 8);
    const stored = await newtab.evaluate(() => chrome.storage.sync.get('settings'));
    expect((stored.settings as { dockPos: string }).dockPos).toBe('top');
    await newtab.reload();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-dock-pos', 'top');
  });
});

test.describe('page layout', () => {
  const box = (page: import('@playwright/test').Page, id: string) => page.locator(id).evaluate((el) => el.getBoundingClientRect().toJSON() as DOMRect);

  test('Centered stores nothing, and Top puts the search bar at the top before the first frame', async ({ newtab }) => {
    const before = await box(newtab, '#bar');
    await newtab.click('#gear');
    await go(newtab, 'layout');
    await newtab.click('label[for="set-layout-top"]');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-layout', '');
    const top = await box(newtab, '#bar');
    expect(top.y).toBeLessThan(before.y - 100);
    expect(Math.abs(top.x + top.width / 2 - 640)).toBeLessThan(2);
    expect(await newtab.evaluate(() => chrome.storage.sync.get('layout'))).toEqual({});
    await newtab.reload();
    // Placed by the first-paint script, before the page code runs.
    expect((await box(newtab, '#bar')).y).toBeCloseTo(top.y, 0);
  });

  test('arrange mode moves a part, snaps to the middle, resizes, and keeps it as Custom', async ({ newtab }) => {
    await newtab.click('#gear');
    await go(newtab, 'layout');
    await newtab.click('#arrOpen');
    await expect(newtab.locator('#arrBar')).toBeVisible();
    await expect(newtab.locator('#panel')).not.toHaveClass(/open/);
    const ov = newtab.locator('#partSearch .part-ov');
    const r = await box(newtab, '#partSearch');
    await newtab.mouse.move(r.x + 200, r.y + 20);
    await newtab.mouse.down();
    await newtab.mouse.move(r.x + 205, r.y - 100, { steps: 4 });
    await expect(newtab.locator('#arrGuide')).toBeVisible();
    await newtab.mouse.move(r.x + 400, r.y - 100, { steps: 4 });
    await newtab.mouse.up();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-layout', '');
    const moved = await box(newtab, '#partSearch');
    expect(moved.x).toBeGreaterThan(r.x + 150);
    expect(moved.y).toBeLessThan(r.y - 80);
    await expect(newtab.locator('#arr-free')).toBeChecked();
    // Shift with an arrow key resizes from the right edge.
    await ov.focus();
    await newtab.keyboard.press('Shift+ArrowLeft');
    expect((await box(newtab, '#partSearch')).width).toBeLessThan(moved.width - 10);
    await newtab.waitForTimeout(400);
    const stored = (await newtab.evaluate(() => chrome.storage.sync.get('layout'))).layout as { search: { x: number; w: number } };
    expect(stored.search.x).toBeGreaterThan(0.5);
    expect(stored.search.w).toBeLessThan(640);
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#arrBar')).toBeHidden();
    await newtab.reload();
    expect((await box(newtab, '#partSearch')).x).toBeCloseTo(moved.x, 0);
  });

  test('hide a part in arrange mode and bring it back, and cards for the greeting and bookmarks', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('A', 'https://a.example.com')] } });
    await newtab.click('#gear');
    await go(newtab, 'bookmarks');
    await newtab.click('label[for="cardBm"]');
    await expect(newtab.locator('#partBm')).toHaveAttribute('data-card', '');
    await go(newtab, 'layout');
    await newtab.click('#arrOpen');
    await newtab.locator('#partGreet .part-ov [data-act="hide"]').click();
    await expect(newtab.locator('#greet')).toBeHidden();
    await newtab.getByRole('button', { name: '+ Greeting' }).click();
    await expect(newtab.locator('#greet')).toBeVisible();
    await newtab.locator('#partGreet .part-ov [data-act="card"]').click();
    await expect(newtab.locator('#partGreet')).toHaveAttribute('data-card', '');
    await newtab.locator('#partSearch .part-ov').focus();
    await newtab.keyboard.press('Delete');
    await expect(newtab.locator('#bar')).toBeHidden();
    await expect(newtab.getByRole('button', { name: '+ Search bar' })).toBeVisible();
  });

  test('a narrow window keeps the column, and the backup carries a custom layout', async ({ newtab }) => {
    const lay = { greet: { x: 0.1, y: 0.2, w: 0 }, search: { x: 0.1, y: 0.4, w: 500 }, bm: { x: 0.1, y: 0.6, w: 500 } };
    await seed(newtab, { settings: { layout: 'free' }, layout: lay });
    await expect.poll(async () => (await box(newtab, '#bar')).x).toBeLessThan(200);
    await newtab.setViewportSize({ width: 700, height: 800 });
    await expect.poll(async () => { const b = await box(newtab, '#bar'); return Math.round(b.x + b.width / 2); }).toBe(350);
    await newtab.setViewportSize({ width: 1280, height: 800 });
    await newtab.click('#gear');
    await go(newtab, 'more');
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
    const data = JSON.parse(readFileSync((await download.path())!, 'utf8'));
    expect(data.layout.search.w).toBe(500);
  });
});

test.describe('0.16.0', () => {
  test('the bar suggests your own links from every page, the dock and projects, and opens one with the keys', async ({ newtab }) => {
    await seed(newtab, {
      pages: [{ n: 0 }, { n: 1 }],
      set0: { name: 'Home', items: [bm('Gmail', 'https://mail.google.com')] },
      set1: { name: 'Work', items: [bm('GitHub', 'https://github.com/mrhossen')] },
      p_ab12: { name: 'Launch', hue: 0, links: [{ n: 'Gist', u: 'https://gist.github.com/x' }] },
    });
    await newtab.reload();
    await newtab.locator('#q').pressSequentially('gi');
    const opts = newtab.getByRole('option');
    await expect(opts).toHaveCount(2);
    await expect(opts.first()).toContainText('GitHub');
    await expect(opts.first()).toContainText('Work');
    await expect(opts.nth(1)).toContainText('Launch');
    await expect(newtab.locator('#q')).toHaveAttribute('aria-expanded', 'true');
    await newtab.keyboard.press('ArrowDown');
    await expect(opts.first()).toHaveAttribute('aria-selected', 'true');
    await newtab.keyboard.press('Enter');
    await expect(newtab).toHaveURL('https://github.com/mrhossen');
  });

  test('Esc closes the suggestions, Enter without a pick still searches, and the switch turns them off', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('Gmail', 'https://mail.google.com')] } });
    await newtab.reload();
    await newtab.locator('#q').pressSequentially('gm');
    await expect(newtab.getByRole('option')).toHaveCount(1);
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#sugg')).toBeHidden();
    await expect(newtab.locator('#q')).toHaveValue('gm');
    await newtab.click('#gear');
    await go(newtab, 'search');
    await newtab.click('label[for="suggest"]');
    await newtab.click('#closePanel');
    await newtab.locator('#q').fill('');
    await newtab.locator('#q').pressSequentially('gm');
    await expect(newtab.locator('#sugg')).toBeHidden();
    await newtab.keyboard.press('Enter');
    await expect(newtab).toHaveURL(/[?&]q=gm/);
  });

  test('find a setting shows matching rows from every screen', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.fill('#setFind', 'zen');
    await expect(newtab.getByText('Zen mode', { exact: true })).toBeVisible();
    await expect(newtab.getByText('Glass strength')).toBeHidden();
    await newtab.fill('#setFind', 'storage');
    await expect(newtab.locator('#storeUse')).toContainText('Synced data uses');
    await newtab.fill('#setFind', 'qqqq');
    await expect(newtab.locator('#findNone')).toBeVisible();
    await newtab.locator('#setFind').press('Escape');
    await expect(newtab.locator('#setFind')).toHaveValue('');
    await expect(newtab.locator('#panel')).toHaveClass(/open/);
    await expect(newtab.locator('#findNone')).toBeHidden();
  });

  test('More shows how much sync storage is used', async ({ newtab }) => {
    await newtab.click('#gear');
    await go(newtab, 'more');
    await expect(newtab.locator('#storeUse')).toHaveText(/Synced data uses \d+\.\d KB of the 100 KB/);
  });

  test('a full sync storage shows a notice once', async ({ newtab }) => {
    // The notice is set up by later.js, which loads after the first frame.
    await newtab.evaluate(() => import(new URL('assets/later.js', location.href).href));
    await newtab.evaluate(() => dispatchEvent(new CustomEvent('nexchrome:full')));
    await expect(newtab.getByRole('alert')).toContainText('Sync storage is full');
    await newtab.getByRole('button', { name: 'See storage' }).click();
    await expect(newtab.locator('#pane-more')).toBeVisible();
  });

  test('backups carry uploaded icons', async ({ newtab }) => {
    const icon = 'data:image/png;base64,iVBORw0KGgo=';
    await newtab.evaluate((i) => chrome.storage.local.set({ ic_abcd1234: i }), icon);
    await seed(newtab, { set0: { name: 'Home', items: [{ ...bm('A', 'https://a.example.com'), ic: 'abcd1234' }] } });
    await newtab.reload();
    await newtab.click('#gear');
    await go(newtab, 'more');
    const [download] = await Promise.all([newtab.waitForEvent('download'), newtab.click('#backupExport')]);
    const data = JSON.parse(readFileSync((await download.path())!, 'utf8'));
    expect(data.icons).toEqual({ abcd1234: icon });
    await newtab.evaluate(() => chrome.storage.local.remove('ic_abcd1234'));
    await newtab.locator('#backupInput').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
    await expect(newtab.locator('#backupNote')).toContainText('Imported');
    expect(await newtab.evaluate(() => chrome.storage.local.get('ic_abcd1234'))).toEqual({ ic_abcd1234: icon });
  });

  test('the first-run card picks a look, adds sites and a name, and goes away for good', async ({ newtab }) => {
    await newtab.evaluate(() => (localStorage.setItem('nx-start-test', '1'), localStorage.removeItem('nx-start')));
    await newtab.reload();
    await expect(newtab.getByRole('heading', { name: 'Welcome to Nex Tab' })).toBeVisible();
    await newtab.getByRole('button', { name: 'Glass' }).click();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    await newtab.getByRole('button', { name: 'GitHub', exact: true }).click();
    await newtab.getByRole('button', { name: 'YouTube', exact: true }).click();
    await expect(newtab.locator('#tiles .tile')).toHaveCount(2);
    await expect(newtab.getByRole('button', { name: 'GitHub', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await newtab.getByRole('button', { name: 'GitHub', exact: true }).click();
    await expect(newtab.locator('#tiles .tile')).toHaveCount(1);
    await newtab.getByLabel('Your name').fill('Rahat');
    await expect(newtab.locator('#greet')).toHaveText(/, Rahat$/);
    await newtab.getByRole('button', { name: 'Done' }).click();
    await expect(newtab.locator('.start')).toHaveCount(0);
    await newtab.reload();
    await expect(newtab.locator('#tiles .tile')).toHaveCount(1);
    await expect(newtab.locator('.start')).toHaveCount(0);
  });

  test('the first-run card does not show where something is already set up', async ({ newtab }) => {
    await seed(newtab, { set0: { name: 'Home', items: [bm('A', 'https://a.example.com')] } });
    await newtab.evaluate(() => (localStorage.setItem('nx-start-test', '1'), localStorage.removeItem('nx-start')));
    await newtab.reload();
    await expect(newtab.locator('#tiles .tile')).toHaveCount(1);
    await newtab.waitForTimeout(300);
    await expect(newtab.locator('.start')).toHaveCount(0);
  });

  test('Back from the focus reload does not send you forward again', async ({ newtab, extId }) => {
    await newtab.evaluate(() => chrome.storage.sync.set({ settings: { v: 1, focusBar: true } }));
    await newtab.goto('https://example.com/');
    await newtab.goto(`chrome-extension://${extId}/newtab.html`);
    await expect(newtab).toHaveURL(/newtab\.html\?f=1$/);
    await newtab.goBack();
    await expect(newtab).toHaveURL(/newtab\.html$/);
    await newtab.waitForTimeout(500);
    await expect(newtab).toHaveURL(/newtab\.html$/);
  });
});

test.describe('0.17.0', () => {
  test('Background: Minimal offers Glass, and a photo picked from the Photos list becomes the background', async ({ newtab }) => {
    await newtab.click('#gear');
    await expect(newtab.locator('#sum-bg')).toHaveText('Plain');
    await go(newtab, 'bg');
    await expect(newtab.locator('#bgStyles')).toBeHidden();
    await newtab.click('#toGlass');
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
    // Colors, Scenes and Photos each list their own backgrounds.
    await expect(newtab.locator('#bgKind-c')).toBeChecked();
    await expect(newtab.locator('#bgStyles')).toBeVisible();
    await expect(newtab.locator('#bgScenes')).toBeHidden();
    await newtab.click('label[for="bgKind-p"]');
    await expect(newtab.locator('#bgStyles')).toBeHidden();
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'glow');
    await newtab.click('label[for="wpre-alpine"]');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'photo');
    await expect(newtab.locator('#wpre-alpine')).toBeChecked();
    await newtab.click('#setBack');
    await expect(newtab.locator('#sum-bg')).toHaveText('Photo');
    // Reset this page puts the background back, and the screen follows it to Colors.
    await go(newtab, 'bg');
    await expect(newtab.locator('#bgKind-p')).toBeChecked();
    await newtab.click('#pane-bg [data-reset]');
    await expect(newtab.locator('#wall')).toHaveAttribute('data-bg', 'glow');
    await expect(newtab.locator('#bgKind-c')).toBeChecked();
    await expect(newtab.locator('#stage')).toHaveAttribute('data-theme', 'glass');
  });

  test('with pages shown as icons, each page in the list has an icon button that opens the icons to choose from', async ({ newtab }) => {
    await seed(newtab, { settings: { sets: '2' } });
    await expect(newtab.locator('#pgRail .pg-mark[data-n]')).toHaveCount(2);
    await newtab.click('#gear');
    await go(newtab, 'pages');
    await expect(newtab.locator('#pgList li')).toHaveCount(2);
    await expect(newtab.locator('#pgList [aria-expanded]:not(.pg-at)')).toHaveCount(0);
    await newtab.click('label[for="set-pgMarks-icon"]');
    const ic = newtab.locator('#pgList [aria-expanded]:not(.pg-at)');
    await expect(ic).toHaveCount(2);
    await ic.nth(1).click();
    await expect(ic.nth(1)).toHaveAttribute('aria-expanded', 'true');
    await expect(newtab.locator('#pgList .pg-icons button')).toHaveCount(16);
    await expect(newtab.locator('#pgList .pg-icons [aria-pressed="true"]')).toBeFocused();
    // Escape closes the icons first, and leaves the panel on the Pages screen.
    await newtab.keyboard.press('Escape');
    await expect(newtab.locator('#pgList .pg-icons')).toHaveCount(0);
    await expect(newtab.locator('#pane-pages')).toBeVisible();
    await ic.nth(1).click();
    await newtab.locator('#pgList .pg-icons [aria-label="star"]').click();
    await expect(newtab.locator('#pgList .pg-icons')).toHaveCount(0);
    await newtab.waitForTimeout(400);
    const pages = (await newtab.evaluate(() => chrome.storage.sync.get('pages'))).pages as { ic?: string }[];
    expect(pages[1].ic).toBe('star');
    await ic.nth(1).click();
    await expect(newtab.locator('#pgList .pg-icons [aria-pressed="true"]')).toHaveAttribute('aria-label', 'star');
  });

  test('changing page slides the old page out and the new one in, and not at all with reduced motion', async ({ newtab }) => {
    await seed(newtab, {
      settings: { sets: '2' },
      set0: { name: 'Home', items: [bm('A', 'https://a.example.com')] },
      set1: { name: 'Work', items: [bm('W', 'https://w.example.com')] },
    });
    const marks = newtab.locator('#pgRail .pg-mark[data-n]'), stage = newtab.locator('#stage');
    await expect(marks).toHaveCount(2);
    await marks.nth(1).click();
    // The page on screen leaves first, toward the top when the next page is below it.
    await expect(stage).toHaveAttribute('data-turn', 'do');
    await expect(newtab.locator('.tile-name')).toHaveText(['A']);
    await expect(stage).toHaveAttribute('data-turn', 'd');
    await expect(newtab.locator('.tile-name')).toHaveText(['W']);
    await expect(stage).not.toHaveAttribute('data-turn', /./);
    // Two quick presses both count: the first move ends at once when the second starts.
    await newtab.locator('body').click({ position: { x: 600, y: 5 } });
    await newtab.keyboard.press('PageUp');
    await newtab.keyboard.press('PageDown');
    await expect(stage).not.toHaveAttribute('data-turn', /./);
    await expect(newtab.locator('.tile-name')).toHaveText(['W']);
    await newtab.emulateMedia({ reducedMotion: 'reduce' });
    await newtab.keyboard.press('PageUp');
    expect(await stage.getAttribute('data-turn')).toBeNull();
    await expect(newtab.locator('.tile-name')).toHaveText(['A']);
  });

  test('find a setting names the screen each match is on, and settings screens slide only with motion on', async ({ newtab }) => {
    await newtab.click('#gear');
    await newtab.fill('#setFind', 'per row');
    await expect(newtab.locator('#pane-home')).toBeHidden();
    await expect(newtab.locator('#pane-bookmarks')).toBeVisible();
    expect(await newtab.locator('#pane-bookmarks').evaluate((e) => getComputedStyle(e, '::before').content)).toBe('"Bookmarks"');
    await expect(newtab.locator('#pane-search')).toBeHidden();
    await expect(newtab.locator('label[for="set-bmCols-4"]')).toBeVisible();
    // A match inside Advanced shows without opening it by hand.
    await newtab.fill('#setFind', 'cursor');
    await expect(newtab.locator('label[for="focusBar"]')).toBeVisible();
    await newtab.fill('#setFind', '');
    await expect(newtab.locator('#pane-home')).toBeVisible();
    await newtab.click('#go-search');
    await expect(newtab.locator('#pane-search')).toHaveClass(/fwd/);
    await expect(newtab.locator('label[for="focusBar"]')).toBeHidden();
    await newtab.locator('#pane-search summary').click();
    await expect(newtab.locator('label[for="focusBar"]')).toBeVisible();
    await newtab.emulateMedia({ reducedMotion: 'reduce' });
    await newtab.click('#setBack');
    await expect(newtab.locator('#pane-home')).not.toHaveClass(/rev/);
    await expect(newtab.locator('#pane-search')).toBeHidden();
  });
});
