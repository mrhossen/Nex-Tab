// Builds the first-paint script as a small classic script. It runs synchronously in the page
// before anything paints, so it cannot be an ES module (modules are deferred).
import { build } from 'esbuild';

await build({
  entryPoints: ['src/boot.ts'],
  outfile: 'dist/boot.js',
  bundle: true,
  minify: true,
  format: 'iife',
  target: 'chrome120',
  legalComments: 'none',
});
console.log('built dist/boot.js');

// Scene drawings: a separate style sheet, loaded only when a scene is used.
await build({ entryPoints: ['src/styles/scenes.css'], outfile: 'dist/scenes.css', minify: true, loader: { '.css': 'css' }, target: 'chrome120', legalComments: 'none' });
console.log('built dist/scenes.css');
