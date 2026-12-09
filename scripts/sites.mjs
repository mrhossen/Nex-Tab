// Builds the ready-made site icons from the site list. Run by hand with `npm run sites` after the list changes;
// its output (public/sites/*.svg and src/sites/data.ts) is committed, so a normal build does not need it.
//
// The icons are the one-color drawings of Simple Icons (pinned in package.json, a CC0 collection). Each brand's
// shape is used unchanged, as a shortcut to that brand's own site and nothing else. A brand that asks for its
// icon to go is removed by deleting its line's icon name in scripts/sites/site-list.txt and running this again.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const OUT = 'public/sites';
const LIMIT = 4.5 * 1024;
const rows = readFileSync('scripts/sites/site-list.txt', 'utf8').split('\n').filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('|').map((x) => x.trim()));

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) rmSync(`${OUT}/${f}`);
const lines = [], skipped = [];
for (const [name, host, icon, color] of rows) {
  if (!icon) continue;
  // Matching is by host name, so an address with a path (Jira) waits for the sites browser.
  if (host.includes('/')) { skipped.push(`${name}: address has a path`); continue; }
  const svg = readFileSync(`node_modules/simple-icons/icons/${icon}.svg`, 'utf8');
  const d = svg.match(/^<svg role="img" viewBox="0 0 24 24" xmlns="http:\/\/www\.w3\.org\/2000\/svg"><title>[^<]*<\/title><path d="([-\d\sa-zA-Z.,]+)"\/><\/svg>$/);
  if (!d) throw new Error(`${icon}.svg is not one plain path`);
  const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d[1]}"/></svg>`;
  if (out.length > LIMIT) { skipped.push(`${name}: icon is over 4.5 KB`); continue; }
  if (!/^#[0-9a-f]{6}$/.test(color) || !/^[a-z0-9_]{1,40}$/.test(icon)) throw new Error(`bad row for ${name}`);
  writeFileSync(`${OUT}/${icon}.svg`, out);
  // host, icon name (left out when it is the first word of the host) and color.
  lines.push([host, icon === host.split('.')[0] ? '' : icon, color.slice(1)].join(' '));
}
writeFileSync('src/sites/data.ts', `// Made by scripts/sites.mjs from scripts/sites/site-list.txt. Do not edit by hand.\n// One site per line: host, icon name (empty when it is the first word of the host), color.\nexport const SITES = \`${lines.join('\n')}\`;\n`);
console.log(`${lines.length} icons written to ${OUT}`);
for (const s of skipped) console.log('skipped ' + s);
