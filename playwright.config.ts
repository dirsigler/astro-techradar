import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'example',
      testMatch: /example\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4322',
      },
    },
    {
      name: 'custom-config',
      testMatch: /custom-config\.spec\.ts/,
      use: {
        ...devices['Desktop Chrome'],
        baseURL: 'http://127.0.0.1:4323',
      },
    },
  ],
  webServer: [
    {
      command:
        'npm --prefix example run build && npm --prefix example run preview -- --port 4322 --host 127.0.0.1 --ignore-lock',
      url: 'http://127.0.0.1:4322',
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command:
        'npx astro build --root e2e/fixtures/custom-config && npx astro preview --root e2e/fixtures/custom-config --port 4323 --host 127.0.0.1 --ignore-lock',
      url: 'http://127.0.0.1:4323/techradar/',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
