import { defineConfig } from 'vite';

// One page, no framework. The first-paint script (boot.ts) is built separately by
// scripts/build-boot.mjs as a classic script, because it must run before the first frame.
export default defineConfig({
  root: 'src',
  publicDir: '../public',
  base: '',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'chrome120',
    modulePreload: { polyfill: false },
    cssCodeSplit: true,
    sourcemap: false,
    reportCompressedSize: false,
    rollupOptions: {
      input: 'src/newtab.html',
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: 'assets/[name][extname]',
      },
    },
  },
});
