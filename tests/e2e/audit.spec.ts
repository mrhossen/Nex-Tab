// Readability audit for Glass. Runs only with AUDIT=<folder>: saves the area behind the bookmark names and
// the search bar text for every background, palette and appearance, with the text hidden, for
// scripts/contrast.py to measure.
import { seed, test } from './fixtures';

const dir = process.env.AUDIT;
test.skip(!dir, 'set AUDIT to a folder to run the readability audit');

const items = ['GitHub', 'Gmail', 'YouTube', 'Figma', 'Notion', 'Wikipedia'].map((name, i) => ({ name, url: `https://s${i}.example.com` }));

test('backgrounds', async ({ newtab }) => {
  test.setTimeout(600_000);
  await seed(newtab, { set0: { name: 'Home', items } });
  await newtab.addStyleTag({ content: '.tile-name, .tile-letter, #q::placeholder { color: transparent !important; } .tile-icon { visibility: hidden; }' });
  for (const scheme of ['light', 'dark']) {
    for (const bg of ['glow', 'swirl', 'aurora', 'bokeh', 'plain', 'gradient', 'halo']) {
      for (const wall of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12']) {
        await seed(newtab, { settings: { theme: 'glass', scheme, bg, wall } });
        await newtab.waitForFunction(([b, w]) => document.getElementById('wall')!.dataset.bg === b && document.getElementById('stage')!.dataset.wall === w, [bg, wall]);
        await newtab.waitForTimeout(520); // stays under the sync storage limit of 120 writes a minute
        const names = await newtab.locator('.tile-name').first().boundingBox();
        const last = await newtab.locator('.tile-name').last().boundingBox();
        await newtab.screenshot({ path: `${dir}/${scheme}-${bg}-${wall}-names.png`, clip: { x: names!.x, y: names!.y, width: last!.x + last!.width - names!.x, height: names!.height } });
        const bar = await newtab.locator('#q').boundingBox();
        await newtab.screenshot({ path: `${dir}/${scheme}-${bg}-${wall}-bar.png`, clip: { x: bar!.x, y: bar!.y + 10, width: 200, height: bar!.height - 20 } });
      }
    }
  }
});

// Scenes are always dark, whatever the appearance setting, so each is checked once with light text.
test('scenes', async ({ newtab }) => {
  test.setTimeout(120_000);
  await seed(newtab, { set0: { name: 'Home', items } });
  await newtab.addStyleTag({ content: '.tile-name, .tile-letter, #q::placeholder { color: transparent !important; } .tile-icon { visibility: hidden; }' });
  const scenes = ['polar', 'ocean', 'charcoal', 'borealis', 'corners', 'goldbokeh', 'grid', 'network', 'code', 'binary', 'milkyway', 'galaxy', 'nebula', 'stars', 'nebworld', 'saturn', 'horizon', 'redplanet', 'alien', 'dream'];
  for (const bg of scenes) {
    await seed(newtab, { settings: { theme: 'glass', scheme: 'light', bg, wall: '1' } });
    await newtab.waitForFunction((b) => document.getElementById('wall')!.dataset.bg === b && document.getElementById('stage')!.dataset.scheme === 'dark', bg);
    await newtab.waitForTimeout(520);
    const names = await newtab.locator('.tile-name').first().boundingBox();
    const last = await newtab.locator('.tile-name').last().boundingBox();
    await newtab.screenshot({ path: `${dir}/dark-${bg}-scene-names.png`, clip: { x: names!.x, y: names!.y, width: last!.x + last!.width - names!.x, height: names!.height } });
    const bar = await newtab.locator('#q').boundingBox();
    await newtab.screenshot({ path: `${dir}/dark-${bg}-scene-bar.png`, clip: { x: bar!.x, y: bar!.y + 10, width: 200, height: bar!.height - 20 } });
  }
});
