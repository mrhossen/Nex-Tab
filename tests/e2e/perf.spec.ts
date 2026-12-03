// Weight audit numbers for docs/audit.md. Runs only with PERF=1.
import { seed, test } from './fixtures';

test.skip(!process.env.PERF, 'set PERF=1 to measure');

const metrics = async (page: import('@playwright/test').Page) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  await page.waitForTimeout(1500);
  await cdp.send('HeapProfiler.collectGarbage');
  const { metrics } = await cdp.send('Performance.getMetrics');
  const m = Object.fromEntries(metrics.map((x) => [x.name, x.value]));
  const fcp = await page.evaluate(() => performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? -1);
  const res = await page.evaluate(() => performance.getEntriesByType('resource').map((r) => (r as PerformanceResourceTiming).name.split('/').pop()));
  return { heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners, fcp: Math.round(fcp), res };
};

test('measure', async ({ context, newtab }) => {
  const items = Array.from({ length: 12 }, (_, i) => ({ name: 'Site ' + i, url: `https://s${i}.example.com` }));
  await seed(newtab, { set0: { name: 'Home', items } });
  for (const [label, settings] of [['minimal', {}], ['glass', { theme: 'glass' }]] as const) {
    await seed(newtab, { settings });
    await newtab.reload();
    console.log(label, JSON.stringify(await metrics(newtab)));
  }
  await seed(newtab, { settings: { theme: 'glass' }, wl: ['a', 'b', 'c'],
    w_a: { id: 'a', type: 'note', z: 's', a: 'tl', d: {} }, w_b: { id: 'b', type: 'todo', z: 'm', a: 'tr', d: {} }, w_c: { id: 'c', type: 'year', z: 's', a: 'br', d: {} } });
  await newtab.reload();
  console.log('glass+3 widgets', JSON.stringify(await metrics(newtab)));
  const ntp = await context.newPage();
  await ntp.goto('chrome://new-tab-page/');
  console.log('chrome ntp', JSON.stringify(await metrics(ntp)));
  const blurred = await newtab.evaluate(() => [...document.querySelectorAll('*')].filter((e) => getComputedStyle(e).backdropFilter !== 'none').length);
  console.log('blurred elements (glass + 3 widgets):', blurred);
});
