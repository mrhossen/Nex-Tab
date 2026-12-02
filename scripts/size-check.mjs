// Enforces the weight budget from the plan. Fails (exit 1) when any row is over.
//   First paint: the page, the first-paint script, and the scripts and styles the page links.
//   Everything:  every script, style and page in the build, including parts loaded on demand.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const FIRST_PAINT_BUDGET = 25 * 1024;
const TOTAL_BUDGET = 45 * 1024;
// Welcome message fonts are not code and load only when picked, one at a time, so each has its own limit.
const FONT_BUDGET = 40 * 1024;

const gz = (file) => gzipSync(readFileSync(join(DIST, file)), { level: 9 }).length;
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  return statSync(p).isDirectory() ? walk(p) : [relative(DIST, p)];
});

const files = walk(DIST);
// Scene drawings are art, not code, and load only when a scene is used, so they have their own limit.
const SCENES = 'scenes.css';
const SCENES_BUDGET = 8 * 1024;
// The Theme tab's builder makes Chrome theme files and loads only when that tab is opened, so it has its own limit.
const THEME = ['assets/theme.js', 'assets/theme.css'];
const THEME_BUDGET = 10 * 1024;
const code = files.filter((f) => /\.(js|css|html)$/.test(f) && f !== SCENES && !THEME.includes(f));
const html = readFileSync(join(DIST, 'newtab.html'), 'utf8');
const linked = [...html.matchAll(/(?:src|href)="\.?\/?([^"]+\.(?:js|css))"/g)].map((m) => m[1]);
const firstPaint = ['newtab.html', ...new Set(linked)];

const problems = [];
const sum = (list) => list.reduce((n, f) => n + gz(f), 0);
const fp = sum(firstPaint), all = sum(code);

// Structure rows: no background worker, no content scripts, no host access.
const manifest = JSON.parse(readFileSync(join(DIST, 'manifest.json'), 'utf8'));
for (const key of ['background', 'content_scripts', 'host_permissions', 'optional_host_permissions', 'web_accessible_resources']) {
  if (manifest[key]) problems.push(`manifest has "${key}"`);
}
const allowed = new Set(['storage', 'search', 'favicon']);
for (const p of manifest.permissions || []) if (!allowed.has(p)) problems.push(`unexpected permission "${p}"`);

// Network row: nothing in the shipped code may call out.
const NETWORK = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\s*\(|new\s+(XMLHttpRequest|WebSocket|EventSource)\b/;
for (const f of code.filter((f) => f.endsWith('.js'))) {
  const src = readFileSync(join(DIST, f), 'utf8');
  if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
  if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
}

const kb = (n) => (n / 1024).toFixed(1) + ' KB';
console.log('First paint (gzip):');
for (const f of firstPaint) console.log(`  ${f.padEnd(34)} ${kb(gz(f))}`);
console.log(`  ${'total'.padEnd(34)} ${kb(fp)} of ${kb(FIRST_PAINT_BUDGET)}`);
console.log('Loaded on demand (gzip):');
for (const f of code.filter((f) => !firstPaint.includes(f))) console.log(`  ${f.padEnd(34)} ${kb(gz(f))}`);
console.log(`All code: ${kb(all)} of ${kb(TOTAL_BUDGET)}`);
if (files.includes(SCENES)) {
  console.log(`Scene drawings, loaded only when a scene is used: ${kb(gz(SCENES))} of ${kb(SCENES_BUDGET)}`);
  if (gz(SCENES) > SCENES_BUDGET) problems.push(`${SCENES} is ${kb(gz(SCENES))}, over ${kb(SCENES_BUDGET)}`);
}
const themeFiles = THEME.filter((f) => files.includes(f));
if (themeFiles.length) {
  const t = themeFiles.reduce((n, f) => n + gz(f), 0);
  console.log(`Theme builder, loaded only when the Theme tab opens: ${kb(t)} of ${kb(THEME_BUDGET)}`);
  if (t > THEME_BUDGET) problems.push(`the theme builder is ${kb(t)}, over ${kb(THEME_BUDGET)}`);
  for (const f of themeFiles.filter((f) => f.endsWith('.js'))) {
    const src = readFileSync(join(DIST, f), 'utf8');
    if (NETWORK.test(src)) problems.push(`${f} contains a network call`);
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${f} evaluates code at runtime`);
  }
}
const fonts = files.filter((f) => f.endsWith('.woff2'));
const size = (f) => statSync(join(DIST, f)).size;
if (fonts.length) {
  const big = fonts.reduce((a, f) => (size(f) > size(a) ? f : a));
  console.log(`Fonts, loaded only when picked: ${fonts.length} files, largest ${big} at ${kb(size(big))} of ${kb(FONT_BUDGET)}`);
  for (const f of fonts) if (size(f) > FONT_BUDGET) problems.push(`${f} is ${kb(size(f))}, over ${kb(FONT_BUDGET)}`);
}

if (fp > FIRST_PAINT_BUDGET) problems.push(`first paint is ${kb(fp)}, over ${kb(FIRST_PAINT_BUDGET)}`);
if (all > TOTAL_BUDGET) problems.push(`all code is ${kb(all)}, over ${kb(TOTAL_BUDGET)}`);
if (problems.length) {
  console.error('\nWeight budget failed:\n  ' + problems.join('\n  '));
  process.exit(1);
}
console.log('\nWeight budget passed.');
