import { test as base, chromium, type BrowserContext, type Page } from '@playwright/test';
import path from 'node:path';

const EXT = path.resolve('dist');

export const test = base.extend<{ context: BrowserContext; extId: string; newtab: Page }>({
  // Recent Chrome builds ignore --load-extension, so the built extension is loaded over CDP instead.
  // eslint-disable-next-line no-empty-pattern
  context: async ({}, use) => {
    const context = await chromium.launchPersistentContext('', {
      channel: 'chromium',
      headless: true,
      viewport: { width: 1280, height: 800 },
      ignoreDefaultArgs: ['--disable-extensions'],
      args: ['--enable-unsafe-extension-debugging'],
    });
    await use(context);
    await context.close();
  },
  extId: async ({ context }, use) => {
    const cdp = await context.browser()!.newBrowserCDPSession();
    const { id } = (await cdp.send('Extensions.loadUnpacked' as never, { path: EXT } as never)) as { id: string };
    await use(id);
  },
  newtab: async ({ context, extId }, use) => {
    const page = await context.newPage();
    // The first-run card shows on a fresh profile; most tests start past it. The first-run tests clear this.
    await context.addInitScript(() => localStorage.getItem('nx-start-test') || localStorage.setItem('nx-start', '1'));
    await page.goto(`chrome-extension://${extId}/newtab.html`);
    await use(page);
  },
});
export const expect = test.expect;

/** Writes straight to chrome.storage.sync, as another device would. */
export async function seed(page: Page, items: Record<string, unknown>): Promise<void> {
  await page.evaluate((i) => chrome.storage.sync.set(i), items);
}
