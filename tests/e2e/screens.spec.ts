// Screenshots for review and for the store listing. Runs only with SHOTS=<folder>.
import { go, seed, test } from './fixtures';

const dir = process.env.SHOTS;
test.skip(!dir, 'set SHOTS to a folder to take screenshots');

const items = [
  ['GitHub', 'https://github.com', 'gh'], ['Gmail', 'https://mail.google.com'], ['YouTube', 'https://youtube.com', 'yt'],
  ['Figma', 'https://figma.com'], ['Notion', 'https://notion.so'], ['Wikipedia', 'https://wikipedia.org', 'w'],
].map(([name, url, key]) => ({ name, url, ...(key ? { key } : {}) }));

const shots: [string, Record<string, unknown>, string?][] = [
  ['minimal-light', { scheme: 'light', name: 'Alex' }],
  ['minimal-dark', { scheme: 'dark' }],
  ['glass-glow', { theme: 'glass', scheme: 'light' }],
  ['glass-aurora-dark', { theme: 'glass', scheme: 'dark', bg: 'aurora', wall: '2' }],
  ['glass-panel', { theme: 'glass', scheme: 'light', bg: 'bokeh', wall: '4' }, 'home'],
  ['glass-panel-page', { theme: 'glass', scheme: 'light', bg: 'halo', wall: '10', name: 'Rahat' }, 'layout'],
  ['glass-panel-widgets', { theme: 'glass', scheme: 'dark', bg: 'swirl', wall: '2' }, 'widgets'],
  ['minimal-panel-more', { scheme: 'light' }, 'more'],
  ['glass-pill-solid', { theme: 'glass', scheme: 'dark', bg: 'gradient', wall: '3', bmShape: 'pill', bmFill: 'solid' }],
  ['minimal-panel-dark', { scheme: 'dark' }, 'bookmarks'],
  ['glass-panel-size', { theme: 'glass', scheme: 'dark', bg: 'nebula', name: 'Alex' }, 'layout'],
  ['glass-panel-scenes', { theme: 'glass', scheme: 'dark', bg: 'galaxy' }, 'bg'],
  ['glass-panel-background', { theme: 'glass', scheme: 'light', bg: 'swirl', wall: '2' }, 'bg'],
  ['minimal-panel-home', { scheme: 'light', name: 'Alex', dock: true }, 'home'],
  ['minimal-panel-search', { scheme: 'light' }, 'search'],
  ['glass-panel-greet', { theme: 'glass', scheme: 'light', bg: 'halo', wall: '10', name: 'Rahat' }, 'greet'],
  ['glass-panel-fonts', { theme: 'glass', scheme: 'dark', bg: 'nebula', name: 'Alex', greetSize: 160, greetFont: 'vibes' }, 'greet'],
  ...['system', 'poppins', 'sora', 'grotesk', 'montserrat', 'comfortaa', 'quicksand', 'bebas', 'righteous', 'fraunces', 'dancing', 'vibes', 'serif', 'mono']
    .map((f): [string, Record<string, unknown>] => [`font-${f}`, { theme: 'glass', scheme: 'dark', bg: 'stars', name: 'Alex', greetSize: 200, greetFont: f }]),
  ...['polar', 'ocean', 'charcoal', 'borealis', 'corners', 'goldbokeh', 'grid', 'network', 'code', 'binary', 'milkyway', 'galaxy', 'nebula', 'stars', 'nebworld', 'saturn', 'horizon', 'redplanet', 'alien', 'dream']
    .map((bg): [string, Record<string, unknown>] => [`scene-${bg}`, { theme: 'glass', scheme: 'light', bg, name: 'Alex' }]),
];

for (const [name, settings, panel] of shots) {
  test(name, async ({ newtab }) => {
    await seed(newtab, { settings, set0: { name: 'Home', items } });
    await newtab.reload();
    if (panel) {
      await newtab.click('#gear');
      await go(newtab, panel);
      await newtab.waitForTimeout(450);
      if (name === 'glass-panel-size') await newtab.locator('[data-seg="pageSize"]').scrollIntoViewIfNeeded();
      if (name === 'glass-panel-fonts') await newtab.locator('[data-seg="greetFont"]').scrollIntoViewIfNeeded();
    }
    await newtab.waitForTimeout(250);
    await newtab.screenshot({ path: `${dir}/${name}.png` });
  });
}

/** A page of widgets in their new shapes, designs and styles. */
const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const WSET = {
  wl: ['n1', 't1', 'y1', 'c1', 'f1', 'h1', 'y2'],
  w_n1: { id: 'n1', type: 'note', z: 's', v: 'tape', k: 'tint', c: 3, a: 'tl', gx: 0, gy: 0, d: { text: 'Call the bank before 3\n\nPick up the books' } },
  w_t1: { id: 't1', type: 'todo', z: 'm', v: 'ring', k: 'card', c: 0, a: 'tr', gx: 0, gy: 0, d: { items: [{ t: 'Review the plan', done: true }, { t: 'Ship the extension', done: false }, { t: 'Reply to Sam', done: false }] } },
  w_y1: { id: 'y1', type: 'year', z: 'c', v: 'ring', k: 'solid', c: 1, a: 'tr', gx: 0, gy: 2, d: {} },
  w_c1: { id: 'c1', type: 'countdown', z: 'p', v: 'number', k: 'photo', b: 'dunes', c: 0, a: 'br', gx: 0, gy: 0, d: { title: 'Launch', date: day(23), from: day(-37) } },
  w_f1: { id: 'f1', type: 'focus', z: 's', v: 'big', k: 'pat', p: 'waves', c: 2, a: 'tr', gx: 1, gy: 2, d: { text: 'Finish the dock', day: day(0), done: false } },
  w_h1: { id: 'h1', type: 'habits', z: 's', v: 'rings', k: 'clear', c: 0, a: 'bl', gx: 0, gy: 0, d: { list: ['Read', 'Walk', 'Water', 'Sleep'].map((name, i) => ({ name, days: [0, 1, 2, 3, 4, 5, 6].filter((j) => (j + i) % 3).map((j) => day(-j)) })) } },
  w_y2: { id: 'y2', type: 'lines', z: 'p', v: 'quote', k: 'tint', c: 6, a: 'tl', gx: 0, gy: 2, d: { text: 'Make it work, then make it small.' } },
};
test('glass-widgets', async ({ newtab }) => {
  await seed(newtab, { settings: { theme: 'glass', scheme: 'light', bg: 'swirl', wall: '5' }, set0: { name: 'Home', items }, ...WSET });
  await newtab.reload();
  await newtab.waitForTimeout(600);
  await newtab.screenshot({ path: `${dir}/glass-widgets.png` });
  await newtab.getByRole('button', { name: 'To-do list options' }).click();
  await newtab.waitForTimeout(200);
  await newtab.screenshot({ path: `${dir}/glass-widget-options.png` });
});
test('minimal-widgets', async ({ newtab }) => {
  await seed(newtab, { settings: { theme: 'minimal', scheme: 'dark' }, set0: { name: 'Home', items }, ...WSET });
  await newtab.reload();
  await newtab.waitForTimeout(600);
  await newtab.screenshot({ path: `${dir}/minimal-widgets.png` });
});
test('widgets-narrow', async ({ newtab }) => {
  await newtab.setViewportSize({ width: 420, height: 860 });
  await seed(newtab, { settings: { theme: 'glass', scheme: 'dark', bg: 'aurora' }, set0: { name: 'Home', items }, ...WSET });
  await newtab.reload();
  await newtab.waitForTimeout(600);
  await newtab.screenshot({ path: `${dir}/widgets-narrow.png` });
});

for (const [size, label] of [['normal', 'normal'], ['auto', 'auto'], ['xwide', 'xwide']]) {
  test(`big-screen-${label}`, async ({ newtab }) => {
    await newtab.setViewportSize({ width: 1920, height: 960 });
    await seed(newtab, { settings: { theme: 'glass', scheme: 'dark', bg: 'galaxy', name: 'Alex', pageSize: size }, set0: { name: 'Home', items } });
    await newtab.reload();
    await newtab.waitForTimeout(400);
    await newtab.screenshot({ path: `${dir}/big-screen-${label}.png` });
  });
}

test('bookmark-colors', async ({ newtab }) => {
  const colored = items.map((b, i) => ({ ...b, ...[{ bg: '#111827' }, { bg: '#ffffff', sc: 120 }, { bg: '#ef4444', sc: 130 }, { bg: '#facc15' }, { bg: '#8b5cf6', sc: 80 }, { bg: '#06b6d4' }][i] }));
  await seed(newtab, { settings: { theme: 'glass', scheme: 'dark', bg: 'nebworld', name: 'Alex', bmSize: 'l' }, set0: { name: 'Home', items: colored } });
  await newtab.reload();
  await newtab.waitForTimeout(400);
  await newtab.screenshot({ path: `${dir}/bookmark-colors.png` });
  await newtab.locator('.tile-wrap').nth(2).hover();
  await newtab.getByRole('button', { name: 'Edit YouTube' }).click();
  await newtab.waitForTimeout(400);
  await newtab.screenshot({ path: `${dir}/bookmark-editor.png` });
});

test('round-own-icons', async ({ newtab }) => {
  const tri = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128"><path d="M64 0L128 112H0z" fill="#22c55e"/><rect y="112" width="128" height="16" fill="#3b82f6"/></svg>');
  await seed(newtab, {
    settings: { theme: 'glass', scheme: 'dark', bg: 'nebworld', bmShape: 'circle', bmSize: 'xl' },
    set0: { name: 'Home', items: [{ name: 'Full', url: 'https://a.example.com', ic: 'aaaaaaaa' }, { name: 'Shrunk', url: 'https://b.example.com', ic: 'aaaaaaaa', sc: 60 }] },
  });
  await newtab.evaluate((d) => chrome.storage.local.set({ ic_aaaaaaaa: d }), tri);
  await newtab.reload();
  await newtab.waitForTimeout(500);
  await newtab.locator('.tiles').screenshot({ path: `${dir}/round-own-icons.png` });
});

test('project-links', async ({ newtab }) => {
  const link = (n: string, u: string) => ({ n, u });
  await seed(newtab, {
    settings: { theme: 'glass', scheme: 'dark', bg: 'aurora', name: 'Alex' },
    set0: { name: 'Home', items },
    wl: ['l1'],
    w_l1: { id: 'l1', type: 'links', z: 'l', a: 'tr', gx: 0, gy: 0, d: { order: ['pa', 'pb', 'pc'], cur: 0 } },
    p_pa: { name: 'Nex Tab', hue: 0, links: [link('Repo', 'https://github.com/you/nex-tab'), link('Issues', 'https://github.com/you/nex-tab/issues'), link('Store', 'https://chromewebstore.google.com'), link('Docs', 'https://developer.chrome.com/docs/extensions'), link('', 'https://figma.com/file/abc')] },
    p_pb: { name: 'Blog', hue: 1, links: [link('Drafts', 'https://notion.so/drafts')] },
    p_pc: { name: 'Client', hue: 2, links: [] },
  });
  await newtab.reload();
  await newtab.waitForTimeout(500);
  await newtab.screenshot({ path: `${dir}/project-links.png` });
  await newtab.locator('.nw-slot').screenshot({ path: `${dir}/project-links-card.png` });
  await newtab.getByRole('button', { name: 'Edit links' }).click();
  await newtab.waitForTimeout(200);
  await newtab.screenshot({ path: `${dir}/project-links-edit.png` });
  await newtab.getByRole('button', { name: 'Done' }).click();
  for (const [z, v] of [['m', 'icons'], ['x', 'icons'], ['s', 'list']]) {
    await newtab.evaluate(([z, v]) => chrome.storage.sync.set({ w_l1: { id: 'l1', type: 'links', z, v, a: 'tr', gx: 0, gy: 0, d: { order: ['pa', 'pb', 'pc'], cur: 0 } } }), [z, v]);
    await newtab.waitForTimeout(500);
    await newtab.locator('.nw-slot').screenshot({ path: `${dir}/project-links-${z}-${v}.png` });
  }
});

test('widgets-011', async ({ newtab }) => {
  const W = (id: string, type: string, z: string, a: string, gx: number, gy: number, more: Record<string, unknown> = {}) => ({ id, type, z, v: more.v ?? undefined, k: 'card', c: 0, a, gx, gy, d: {}, ...more });
  const day = (n: number, y?: number) => {
    const d = new Date();
    d.setDate(d.getDate() + n);
    return `${y ?? d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  await seed(newtab, {
    settings: { theme: 'glass', scheme: 'dark', bg: 'aurora', name: 'Alex' },
    set0: { name: 'Home', items },
    ev: [{ n: "Maya's birthday", k: 'b', d: day(4, 1994), yr: true }, { n: 'Wedding day', k: 'a', d: day(12, 2018), yr: true }, { n: 'Launch', k: 'e', d: day(20), yr: false }],
    wl: ['k1', 'c1', 'w1', 'e1', 'p1'],
    w_k1: W('k1', 'clock', 's', 'tl', 0, 0, { v: 'analog' }),
    w_c1: W('c1', 'cal', 'm', 'bl', 0, 0, { v: 'date' }),
    w_w1: W('w1', 'world', 'm', 'tr', 0, 0, { v: 'dials', d: { cities: [['London', 'Europe/London'], ['New York', 'America/New_York'], ['Tokyo', 'Asia/Tokyo']], here: false } }),
    w_e1: W('e1', 'events', 's', 'tr', 0, 2, { v: 'next' }),
    w_p1: W('p1', 'pad', 's', 'tr', 2, 2, { v: 'lined', d: { text: 'Call the bank\nBuy flowers for Maya\nBook train' } }),
  });
  await newtab.reload();
  await newtab.waitForTimeout(600);
  await newtab.screenshot({ path: `${dir}/widgets-011.png` });
  await newtab.click('#gear');
  await go(newtab, 'widgets');
  await newtab.click('#wGal');
  await newtab.getByRole('tab', { name: /Clock/ }).first().click();
  await newtab.waitForTimeout(300);
  await newtab.screenshot({ path: `${dir}/gallery-clock.png` });
  for (const t of ['Calendar', 'Multi-city clock', 'Birthdays and events']) {
    await newtab.getByRole('tab', { name: t }).click();
    await newtab.waitForTimeout(300);
    await newtab.screenshot({ path: `${dir}/gallery-${t.split(' ')[0].toLowerCase()}.png` });
  }
});

test('gallery-012', async ({ newtab }) => {
  await seed(newtab, { settings: { theme: 'glass', scheme: 'dark', bg: 'aurora', name: 'Alex' } });
  await newtab.reload();
  await newtab.click('#gear');
  await go(newtab, 'widgets');
  await newtab.click('#wGal');
  for (const t of ['Pomodoro timer', 'Weather', 'Moon and sun', 'Prayer times', 'Exchange rate', 'Calculator', 'Water and breaks', 'Quote or word', 'Reading list', 'Recently closed tabs', 'Most visited']) {
    await newtab.getByRole('tab', { name: t }).click();
    await newtab.waitForTimeout(350);
    await newtab.screenshot({ path: `${dir}/gallery-${t.split(' ')[0].toLowerCase()}.png` });
  }
});

/** A drawn landscape photo, so the wallpaper shots need no real photos. */
async function landscape(page: import('@playwright/test').Page, sky: [string, string], hills: string[], name: string) {
  const data = await page.evaluate(([sky, hills]) => {
    const c = Object.assign(document.createElement('canvas'), { width: 2400, height: 1500 });
    const x = c.getContext('2d')!;
    const g = x.createLinearGradient(0, 0, 0, 1500);
    g.addColorStop(0, sky[0]);
    g.addColorStop(1, sky[1]);
    x.fillStyle = g;
    x.fillRect(0, 0, 2400, 1500);
    x.fillStyle = 'rgb(255 240 200 / .85)';
    x.beginPath();
    x.arc(1700, 520, 110, 0, 7);
    x.fill();
    hills.forEach((color, i) => {
      x.fillStyle = color;
      x.beginPath();
      x.moveTo(0, 1500);
      for (let px = 0; px <= 2400; px += 40) x.lineTo(px, 820 + i * 170 + Math.sin(px / (260 + i * 90) + i * 2) * (120 - i * 25));
      x.lineTo(2400, 1500);
      x.fill();
    });
    return c.toDataURL('image/png').split(',')[1];
  }, [sky, hills] as const);
  return { name, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}

test('wallpaper', async ({ newtab }) => {
  await seed(newtab, { settings: { theme: 'glass', name: 'Alex' }, set0: { name: 'Home', items } });
  await newtab.reload();
  await newtab.click('#gear');
  await go(newtab, 'bg');
  await newtab.click('label[for="bgKind-p"]');
  await newtab.setInputFiles('#photoInput', [
    await landscape(newtab, ['#f6b98a', '#fde6c8'], ['#b0706a', '#7d4c5c', '#3f2b44'], 'dusk.png'),
    await landscape(newtab, ['#0b1430', '#2a3c6e'], ['#1d2a52', '#141d3a', '#0a0f22'], 'night.png'),
    await landscape(newtab, ['#8ec5f0', '#e8f4fb'], ['#7fb069', '#4f7f4a', '#2f5233'], 'meadow.png'),
  ]);
  await newtab.click('label[for="wp-0"]');
  await newtab.waitForTimeout(600);
  await newtab.locator('#wpBox').scrollIntoViewIfNeeded();
  await newtab.screenshot({ path: `${dir}/wallpaper-panel.png` });
  await newtab.locator('label[for="photoTint"]').scrollIntoViewIfNeeded();
  await newtab.screenshot({ path: `${dir}/wallpaper-panel-controls.png` });
  await newtab.click('#closePanel');
  await newtab.waitForTimeout(500);
  await newtab.screenshot({ path: `${dir}/wallpaper-dusk.png` });
  await newtab.click('#gear');
  await newtab.click('label[for="wp-1"]');
  await newtab.click('#closePanel');
  await newtab.waitForTimeout(500);
  await newtab.screenshot({ path: `${dir}/wallpaper-night.png` });
});

test('wallpaper-potd', async ({ newtab, context }) => {
  const img = await landscape(newtab, ['#9fd3c7', '#eef7f1'], ['#5c9e8a', '#3b7563', '#20473c'], 'potd.png');
  await context.route(/wikimedia\.org/, (route) => {
    const url = route.request().url();
    if (url.includes('expandtemplates')) return route.fulfill({ json: { expandtemplates: { wikitext: 'Example valley.jpg' } } });
    if (url.includes('action=query')) {
      return route.fulfill({ json: { query: { pages: [{ imageinfo: [{ thumburl: 'https://upload.wikimedia.org/x.jpg', descriptionurl: 'https://commons.wikimedia.org/wiki/File:Example_valley.jpg',
        extmetadata: { Artist: { value: 'A. Photographer' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, ObjectName: { value: 'Morning in the valley' } } }] }] } } });
    }
    return route.fulfill({ contentType: 'image/png', body: img.buffer, headers: { 'access-control-allow-origin': '*' } });
  });
  await seed(newtab, { settings: { theme: 'glass', name: 'Alex', potd: true, bg: 'photo' }, set0: { name: 'Home', items } });
  await newtab.reload();
  await newtab.locator('#credit').waitFor();
  await newtab.waitForTimeout(600);
  await newtab.screenshot({ path: `${dir}/wallpaper-potd.png` });
  await newtab.hover('#credit');
  await newtab.waitForTimeout(400);
  await newtab.screenshot({ path: `${dir}/wallpaper-credit.png` });
});

// The photo browser, with drawn pictures in place of Wikimedia's.
test('photo-browser', async ({ newtab, context }) => {
  const skies: [string, string][] = [['#9fd3c7', '#eef7f1'], ['#f6c38b', '#fbe9d0'], ['#27345a', '#8d6a9f'], ['#7fb2e5', '#e8f3ff'], ['#f08a5d', '#f9ed69'], ['#1b2a41', '#3e5c76']];
  const hills = [['#5c9e8a', '#3b7563', '#20473c'], ['#c98d5a', '#8f5a3c', '#5a3524'], ['#3d3b6e', '#2a2850', '#161533'], ['#6d9f71', '#4a7c59', '#2f5d3a'], ['#b5524a', '#7d2e3b', '#4a1c2c'], ['#324a5f', '#1f3247', '#0c1821']];
  const imgs: Awaited<ReturnType<typeof landscape>>[] = [];
  for (let i = 0; i < 6; i++) imgs.push(await landscape(newtab, skies[i], hills[i], `p${i}.png`));
  let n = 0;
  await context.route(/wikimedia\.org/, (route) => {
    const url = new URL(route.request().url());
    if (url.hostname !== 'commons.wikimedia.org') return route.fulfill({ contentType: 'image/png', body: imgs[n++ % 6].buffer, headers: { 'access-control-allow-origin': '*' } });
    const titles = (url.searchParams.get('titles') ?? '').split('|').map((t) => t.slice(5));
    return route.fulfill({ json: { query: { pages: titles.map((t) => ({ title: 'File:' + t, imageinfo: [{ width: 5120, height: 3200, thumburl: 'https://thumb.wikimedia.org/x/' + encodeURIComponent(t), descriptionurl: 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(t),
      extmetadata: { ObjectName: { value: t.replace(/\.\w+$/, '') }, Artist: { value: 'A. Photographer' }, LicenseShortName: { value: 'CC BY-SA 4.0' }, Restrictions: { value: '' } } }] })) } } });
  });
  await seed(newtab, { settings: { theme: 'glass', scheme: 'light', name: 'Alex' }, set0: { name: 'Home', items } });
  await newtab.reload();
  await newtab.click('#gear');
  await go(newtab, 'bg');
  await newtab.click('label[for="bgKind-p"]');
  await newtab.locator('#daily').scrollIntoViewIfNeeded();
  await newtab.waitForTimeout(450);
  await newtab.screenshot({ path: `${dir}/photo-look.png` });
  await newtab.locator('[data-browse]:visible').click();
  await newtab.waitForTimeout(300);
  await newtab.screenshot({ path: `${dir}/photo-notice.png` });
  await newtab.click('#pbYes');
  await newtab.locator('#pbGrid .pb-th').nth(2).click();
  await newtab.waitForTimeout(700);
  await newtab.screenshot({ path: `${dir}/photo-browser.png` });
  await newtab.click('#pbUse');
  await newtab.locator('#pbSay', { hasText: 'Added' }).waitFor();
  await newtab.waitForTimeout(700);
  await newtab.screenshot({ path: `${dir}/photo-browser-used.png` });
  await newtab.locator('#pbGrid').evaluate((g) => (g.scrollTop = g.scrollHeight));
  await newtab.waitForTimeout(500);
  await newtab.screenshot({ path: `${dir}/photo-browser-more.png` });
  await newtab.setViewportSize({ width: 400, height: 760 });
  await newtab.waitForTimeout(500);
  await newtab.screenshot({ path: `${dir}/photo-browser-narrow.png` });
  await newtab.setViewportSize({ width: 1280, height: 800 });
  await newtab.click('#pbDone');
  await newtab.waitForTimeout(600);
  await newtab.screenshot({ path: `${dir}/photo-used.png` });
  await newtab.click('#gear');
  await newtab.locator('#daily').scrollIntoViewIfNeeded();
  await newtab.waitForTimeout(450);
  await newtab.screenshot({ path: `${dir}/photo-look-after.png` });
  await newtab.click('#closePanel');
  await seed(newtab, { settings: { scheme: 'dark', name: 'Alex' } });
  await newtab.reload();
  await newtab.click('#gear');
  await go(newtab, 'bg');
  await newtab.locator('[data-browse]:visible').click();
  await newtab.locator('#pbGrid .pb-th').nth(5).click();
  await newtab.waitForTimeout(700);
  await newtab.screenshot({ path: `${dir}/photo-browser-minimal-dark.png` });
});

test('minimal-photo-hint', async ({ newtab }) => {
  await seed(newtab, { settings: { scheme: 'light' }, set0: { name: 'Home', items } });
  await newtab.reload();
  await newtab.click('#gear');
  await go(newtab, 'bg');
  await newtab.waitForTimeout(450);
  await newtab.screenshot({ path: `${dir}/minimal-photo-hint.png` });
});

test('wallpaper-ready', async ({ newtab }) => {
  await seed(newtab, { settings: { theme: 'glass', bg: 'photo', wpPre: 'alpine', name: 'Alex' }, set0: { name: 'Home', items } });
  await newtab.reload();
  await newtab.waitForTimeout(800);
  await newtab.screenshot({ path: `${dir}/wallpaper-ready-alpine.png` });
  await newtab.click('#gear');
  await go(newtab, 'bg');
  await newtab.locator('#wpPresets').scrollIntoViewIfNeeded();
  await newtab.waitForTimeout(500);
  await newtab.screenshot({ path: `${dir}/wallpaper-ready-panel.png` });
  await newtab.click('label[for="wpre-aurora"]');
  await newtab.click('#closePanel');
  await newtab.waitForTimeout(800);
  await newtab.screenshot({ path: `${dir}/wallpaper-ready-aurora.png` });
});

test('dock', async ({ newtab }) => {
  const dock = [
    ['Gmail', 'https://mail.google.com'], ['Calendar', 'https://calendar.google.com'], ['Figma', 'https://figma.com'], ['Notion', 'https://notion.so'],
    ['Slack', 'https://slack.com'], ['Spotify', 'https://spotify.com'], ['Maps', 'https://maps.google.com'],
  ].map(([name, url]) => ({ name, url }));
  await seed(newtab, { settings: { theme: 'glass', scheme: 'dark', bg: 'nebworld', name: 'Alex', dock: true }, set0: { name: 'Home', items: items.slice(0, 4) }, dock: { name: 'Dock', items: dock } });
  await newtab.reload();
  await newtab.waitForTimeout(500);
  await newtab.screenshot({ path: `${dir}/dock-card.png` });
  await newtab.locator('#dockList .tile-wrap').nth(3).hover();
  await newtab.waitForTimeout(300);
  await newtab.screenshot({ path: `${dir}/dock-magnify.png` });
  await seed(newtab, { settings: { theme: 'glass', scheme: 'light', bg: 'aurora', wall: '4', dock: true, dockShelf: 'bar', dockShape: 'circle', dockFill: 'solid', bookmarks: false } });
  await newtab.mouse.move(5, 5);
  await newtab.waitForTimeout(500);
  await newtab.screenshot({ path: `${dir}/dock-bar-no-grid.png` });
  await seed(newtab, { settings: { theme: 'minimal', scheme: 'light', dock: true, dockShelf: 'clear', bookmarks: true } });
  await newtab.waitForTimeout(400);
  await newtab.screenshot({ path: `${dir}/dock-clear-minimal.png` });
  await newtab.click('#gear');
  await go(newtab, 'dock');
  await newtab.waitForTimeout(400);
  await newtab.screenshot({ path: `${dir}/dock-settings.png` });
});

test('layouts', async ({ newtab }) => {
  const base = { theme: 'glass', scheme: 'dark', bg: 'nebworld', name: 'Alex' };
  await seed(newtab, { settings: base, set0: { name: 'Home', items } });
  for (const layout of ['top', 'left', 'low']) {
    await seed(newtab, { settings: { ...base, layout, cardBm: layout === 'left', cardGreet: layout === 'left' } });
    await newtab.waitForTimeout(400);
    await newtab.screenshot({ path: `${dir}/layout-${layout}.png` });
  }
  await seed(newtab, { settings: { ...base, layout: 'low', dock: true }, dock: { name: 'Dock', items: items.slice(0, 5) } });
  await newtab.waitForTimeout(400);
  await newtab.screenshot({ path: `${dir}/layout-low-dock.png` });
  await seed(newtab, { settings: { ...base, scheme: 'light', bg: 'aurora', wall: '4', layout: 'col', dock: false } });
  await newtab.click('#gear');
  await go(newtab, 'layout');
  await newtab.waitForTimeout(450);
  await newtab.screenshot({ path: `${dir}/layout-settings.png` });
  await newtab.click('#arrOpen');
  await newtab.waitForTimeout(400);
  await newtab.screenshot({ path: `${dir}/layout-arrange.png` });
});

/** The dock on top (0.13.0): card, bar, magnify with the name below, the Top layout, and the Position option. */
const dockItems = items.concat([['Slack', 'https://slack.com'], ['Maps', 'https://maps.google.com']].map(([name, url]) => ({ name, url })));
const dockShots: [string, Record<string, unknown>, string?][] = [
  ['dock-top-card', { theme: 'glass', scheme: 'dark', bg: 'aurora', wall: '2', dock: true, dockPos: 'top', name: 'Alex' }],
  ['dock-top-bar', { theme: 'glass', scheme: 'light', bg: 'swirl', wall: '5', dock: true, dockPos: 'top', dockShelf: 'bar' }],
  ['dock-top-layout', { theme: 'glass', scheme: 'dark', bg: 'nebula', dock: true, dockPos: 'top', layout: 'top', name: 'Alex' }],
  ['dock-top-minimal', { theme: 'minimal', scheme: 'light', dock: true, dockPos: 'top', dockShelf: 'clear', name: 'Alex' }],
  ['dock-top-magnify', { theme: 'glass', scheme: 'dark', bg: 'galaxy', dock: true, dockPos: 'top', dockSize: 'l' }, 'hover'],
  ['dock-top-settings', { theme: 'glass', scheme: 'dark', bg: 'aurora', wall: '2', dock: true, dockPos: 'top' }, 'dock'],
];
for (const [name, settings, extra] of dockShots) {
  test(name, async ({ newtab }) => {
    await seed(newtab, { settings, set0: { name: 'Home', items }, dock: { name: 'Dock', items: dockItems } });
    await newtab.reload();
    await newtab.waitForTimeout(500);
    if (extra === 'hover') await newtab.locator('#dockList .tile-wrap').nth(3).hover();
    else if (extra) {
      await newtab.click('#gear');
      await go(newtab, extra);
      await newtab.waitForTimeout(450);
    }
    await newtab.waitForTimeout(300);
    await newtab.screenshot({ path: `${dir}/${name}.png` });
  });
}

const PAGES = [{ n: 0, ic: 'home' }, { n: 1, ic: 'work' }, { n: 2, ic: 'code' }, { n: 3, ic: 'music' }];
for (const [label, settings] of [
  ['dots-glass', { theme: 'glass', scheme: 'dark', bg: 'aurora', wall: '2', name: 'Alex' }],
  ['icons-glass', { theme: 'glass', scheme: 'light', bg: 'halo', wall: '10', pgMarks: 'icon', pgBack: 'card' }],
  ['numbers-minimal', { scheme: 'light', pgMarks: 'num' }],
  ['letters-dark-right', { scheme: 'dark', pgMarks: 'let', pgSide: 'right', dock: true }],
] as [string, Record<string, unknown>][]) {
  test(`pages-${label}`, async ({ newtab }) => {
    await seed(newtab, { settings, pages: PAGES, set0: { name: 'Home', items }, set1: { name: 'Work', items: items.slice(0, 3) }, set2: { name: 'Code', items: [] }, set3: { name: 'Music', items: [] } });
    await newtab.reload();
    await newtab.locator('#pgRail .pg-mark').nth(1).hover();
    await newtab.waitForTimeout(300);
    await newtab.screenshot({ path: `${dir}/pages-${label}.png` });
  });
}
test('pages-menu-and-settings', async ({ newtab }) => {
  await seed(newtab, { settings: { theme: 'glass', scheme: 'dark', bg: 'nebula', pgMarks: 'icon' }, pages: PAGES, set0: { name: 'Home', items } });
  await newtab.reload();
  await newtab.locator('#pgRail .pg-mark').nth(1).click({ button: 'right' });
  await newtab.waitForTimeout(300);
  await newtab.screenshot({ path: `${dir}/pages-menu.png` });
  await newtab.locator('#pgMenu').getByRole('button', { name: 'Change icon' }).click();
  await newtab.waitForTimeout(200);
  await newtab.screenshot({ path: `${dir}/pages-icons.png` });
  await newtab.keyboard.press('Escape');
  await newtab.click('#gear');
  await go(newtab, 'pages');
  await newtab.waitForTimeout(450);
  await newtab.screenshot({ path: `${dir}/pages-settings.png` });
});
