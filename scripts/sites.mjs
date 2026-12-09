// Builds the ready-made site icons and the popular sites list from scripts/sites/site-list.txt. Run by hand with
// `npm run sites` after the list changes; its output (public/sites/*.svg and src/sites/data.ts) is committed, so a
// normal build does not need it.
//
// The icons are the one-color drawings of Simple Icons (pinned in package.json, a CC0 collection). Each brand's
// shape is used unchanged, as a shortcut to that brand's own site and nothing else. A brand that asks for its
// icon to go is removed by deleting its line's icon name in the list and running this again.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';

const OUT = 'public/sites';
const LIMIT = 4.5 * 1024;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) rmSync(`${OUT}/${f}`);
const lines = [], skipped = [], seen = new Set();
let icons = 0, sites = 0;
for (const raw of readFileSync('scripts/sites/site-list.txt', 'utf8').split('\n')) {
  if (raw.startsWith('## ')) lines.push('#' + raw.slice(3).trim());
  if (!raw || raw.startsWith('#')) continue;
  let [name, host, icon, color] = raw.split('|').map((x) => x.trim());
  if (!name || !/^[a-z0-9.-]+(\/[a-z0-9/-]+)?$/.test(host) || /[|`\\$]/.test(name) || name.length > 24) throw new Error(`bad row: ${raw}`);
  if (seen.has(host)) throw new Error(`${host} is listed twice`);
  seen.add(host);
  if (icon) {
    if (!/^#[0-9a-f]{6}$/.test(color) || !/^[a-z0-9_]{1,40}$/.test(icon)) throw new Error(`bad icon or color for ${name}`);
    const svg = readFileSync(`node_modules/simple-icons/icons/${icon}.svg`, 'utf8');
    const d = svg.match(/^<svg role="img" viewBox="0 0 24 24" xmlns="http:\/\/www\.w3\.org\/2000\/svg"><title>[^<]*<\/title><path d="([-\d\sa-zA-Z.,]+)"\/><\/svg>$/);
    if (!d) throw new Error(`${icon}.svg is not one plain path`);
    const out = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${d[1]}"/></svg>`;
    if (out.length > LIMIT) {
      skipped.push(`${name}: icon is over 4.5 KB`);
      icon = '';
    } else {
      writeFileSync(`${OUT}/${icon}.svg`, out);
      icons++;
    }
  }
  // host | icon name | color | name. The icon name is left out when it is the first word of the host, and the
  // name when it is that word with a capital. A site with no drawing has no color either.
  const first = host.split('.')[0];
  lines.push([host, icon === first ? '' : icon, icon ? color.slice(1) : '', name === cap(first) ? '' : name].join('|'));
  sites++;
}
writeFileSync('src/sites/data.ts', `// Made by scripts/sites.mjs from scripts/sites/site-list.txt. Do not edit by hand.\n// A line that starts with # names a group. Every other line is a site: host | icon name | color | name.\nexport const SITES = \`${lines.join('\n')}\`;\n`);
console.log(`${sites} sites, ${icons} icons written to ${OUT}`);
for (const s of skipped) console.log('skipped ' + s);
