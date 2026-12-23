import { defineConfig } from '@playwright/test';
const baseURL = 'http://127.0.0.1:4317';
export default defineConfig({
  testDir: './e2e',
  timeout: 60000,
  use: {
    actionTimeout: 8000,
    baseURL,
    channel: process.env['BROWSER_CHANNEL'] || 'chromium',
    locale: 'es-VE',
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: 'npm run start -- --host 127.0.0.1 --port 4317',
    url: baseURL,
    timeout: 120000,
  },
  projects: [
    {
      name: 'mobile',
      use: { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true },
    },
    {
      name: 'tablet',
      use: { viewport: { width: 768, height: 1024 }, isMobile: true, hasTouch: true },
    },
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
  ],
});
