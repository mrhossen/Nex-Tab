// Renders assets/icon.svg to the PNG sizes the manifest and the store need. Run by hand after changing the icon.
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';

const svg = readFileSync('assets/icon.svg', 'utf8');
const browser = await chromium.launch();
const page = await browser.newPage();
for (const size of [16, 32, 48, 128]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}`);
  await page.screenshot({ path: `public/icons/icon${size}.png`, omitBackground: true });
}
// The Web Store's small promo tile, 440 x 280.
await page.setViewportSize({ width: 440, height: 280 });
await page.setContent(`<style>
  html,body{margin:0;width:440px;height:280px;overflow:hidden;font-family:-apple-system,"Segoe UI",system-ui,sans-serif}
  body{display:flex;align-items:center;gap:22px;padding:0 36px;box-sizing:border-box;color:#14161b;
    background:radial-gradient(60% 70% at 10% 15%,#e7c9ff,transparent 70%),radial-gradient(60% 70% at 95% 10%,#bcd0ff,transparent 70%),radial-gradient(70% 70% at 80% 100%,#bdf0ff,transparent 70%),#f1f0fb}
  h1{margin:0;font-size:38px;letter-spacing:-.02em} p{margin:6px 0 0;font-size:16px;color:#4a5160;line-height:1.35}
</style>${svg.replace('<svg ', '<svg width="112" height="112" ')}<div><h1>NexChrome</h1><p>A calm new tab.<br>One bar, your bookmarks,<br>optional frosted glass.</p></div>`);
await page.screenshot({ path: 'store/promo-small.png' });
await browser.close();
console.log('icons written');
