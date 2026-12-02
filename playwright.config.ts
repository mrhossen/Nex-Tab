import { defineConfig } from '@playwright/test';

// Page tests load the built extension (npm run build first) into Chromium.
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI ? 'github' : 'list',
  use: { trace: 'off' },
});
