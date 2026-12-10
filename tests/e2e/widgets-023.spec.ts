import { expect, seed, test } from './fixtures';

// 0.23.0: Timetable, Colors, to-do lists and due dates, focus time and the Focus screen, Save open tabs.
test.beforeEach(async ({ context }) => {
  await context.route(/^https?:\/\//, (route) => route.fulfill({ contentType: 'text/html', body: '<title>stub</title>ok' }));
});
const card = (id: string, type: string, z: string, d: Record<string, unknown>, v?: string) => ({ id, type, z, ...(v ? { v } : {}), k: 'card', c: 0, a: 'tl', gx: 0, gy: 0, d });
const stored = (page: import('@playwright/test').Page, id: string) => page.evaluate((k) => chrome.storage.sync.get(k).then((r) => (r[k] as { d: Record<string, unknown> }).d), 'w_' + id);

test.describe('0.23.0 widgets', () => {
  test('timetable shows what is on now with its join link, and adds a class on every weekday', async ({ newtab }) => {
    const now = new Date(), m = now.getHours() * 60 + now.getMinutes(), dd = now.getDay();
    const s0 = Math.max(0, m - 10), e0 = Math.min(1440, m + 20);
    await seed(newtab, { wl: ['t1'], w_t1: card('t1', 'timetable', 'm', { items: [{ d: dd, s: s0, e: e0, t: 'Design review', r: 'Room 2', u: 'https://meet.example.com/x' }] }, 'next') });
    const tt = newtab.locator('.nw[data-type="timetable"]');
    await expect(tt).toContainText('Design review');
    await expect(tt.locator('.tt-join').first()).toHaveAttribute('href', 'https://meet.example.com/x');
    await tt.hover();
    await newtab.getByRole('button', { name: 'Timetable options' }).click();
    await newtab.getByRole('button', { name: 'Edit', exact: true }).click();
    const title = newtab.locator('.tt-title');
    await expect(title).toBeVisible();
    await title.fill('Maths');
    await newtab.getByLabel('Day of the week').selectOption('wk');
    await newtab.getByLabel('Join link').fill('http://not-secure.example.com');
    await newtab.getByRole('button', { name: 'Add', exact: true }).click();
    await expect(newtab.getByText('A join link starts with https://.')).toBeVisible();
    await newtab.getByLabel('Join link').fill('');
    await newtab.getByRole('button', { name: 'Add', exact: true }).click();
    await expect.poll(async () => ((await stored(newtab, 't1')).items as { t: string }[]).filter((i) => i.t === 'Maths').length).toBe(5);
  });

  test('colors copy as HEX or RGB, and take a typed color', async ({ newtab }) => {
    await seed(newtab, { wl: ['c1'], w_c1: card('c1', 'colors', 'l', { list: ['#5b8def', '#e4572e'] }) });
    await newtab.evaluate(() => {
      navigator.clipboard.writeText = async (t: string) => void ((window as unknown as { clip: string }).clip = t);
    });
    const cw = newtab.locator('.nw[data-type="colors"]');
    await cw.getByRole('button', { name: 'Copy #e4572e' }).click();
    await expect(cw.locator('.cw-say')).toHaveText('Copied #e4572e');
    expect(await newtab.evaluate(() => (window as unknown as { clip: string }).clip)).toBe('#e4572e');
    await cw.getByRole('button', { name: 'Edit' }).click();
    await newtab.locator('label[for="cw-f-rgb"]').click();
    await expect(cw.getByRole('button', { name: 'Copy rgb(91, 141, 239)' })).toBeVisible();
    await newtab.getByLabel('Color code').fill('#0f0');
    await newtab.keyboard.press('Enter');
    await expect.poll(async () => (await stored(newtab, 'c1')).list).toEqual(['#00ff00', '#5b8def', '#e4572e']);
  });

  test('to-do: a second list and due dates', async ({ newtab }) => {
    const day = (n: number) => {
      const d = new Date();
      d.setDate(d.getDate() + n);
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    };
    await seed(newtab, { wl: ['d1'], w_d1: card('d1', 'todo', 'l', { lists: ['Home', 'Work'], items: [{ t: 'Milk', done: false, due: day(0) }, { t: 'Invoice', done: false, l: 1, due: day(-2) }] }, 'list') });
    const td = newtab.locator('.nw[data-type="todo"]');
    await expect(td.locator('.nw-task')).toHaveText(['MilkToday']);
    await td.locator('.nw-klist').click();
    await expect(td.locator('.nw-klist')).toContainText('Work · 1 left');
    await expect(td.locator('.nw-due.late')).toHaveText('2 days late');
  });

  test('pomodoro adds finished work to today, and the Focus screen opens and closes', async ({ newtab }) => {
    await seed(newtab, { wl: ['p1'], w_p1: card('p1', 'timer', 'l', { mode: 'work', endsAt: Date.now() - 1000, round: 0, work: 25 }, 'digits') });
    const tm = newtab.locator('.nw[data-type="timer"]');
    await expect(tm).toContainText('Today: 25 min of focus');
    await tm.getByRole('button', { name: 'Focus screen' }).click();
    const fs = newtab.getByRole('dialog', { name: 'Focus screen' });
    await expect(fs).toBeVisible();
    await expect(fs.locator('.nwf-time')).toHaveText('05:00');
    await fs.getByRole('button', { name: 'Exit' }).click();
    await expect(fs).toHaveCount(0);
  });

  test('project links saves this window\'s tabs as a new project', async ({ newtab }) => {
    await seed(newtab, { wl: ['l1'], w_l1: card('l1', 'links', 'l', { order: ['abc'], cur: 0 }), p_abc: { name: 'Work', hue: 0, links: [] } });
    await expect(newtab.locator('.nw[data-type="links"]')).toBeVisible();
    await newtab.evaluate(() => {
      chrome.permissions.request = (() => Promise.resolve(true)) as typeof chrome.permissions.request;
      chrome.tabs.query = (() => Promise.resolve([
        { url: 'https://github.com/me/app', title: 'GitHub app' }, { url: 'chrome://extensions', title: 'Ext' }, { url: 'https://docs.example.com/', title: 'Docs' },
      ])) as unknown as typeof chrome.tabs.query;
    });
    await newtab.locator('.nw[data-type="links"]').getByRole('button', { name: 'Save open tabs' }).click();
    const name = newtab.locator('.pl-pname');
    await expect(name).toBeFocused();
    await expect(name).toHaveValue(/^Tabs, /);
    await expect(newtab.locator('.pl-item')).toHaveCount(2);
  });
});
