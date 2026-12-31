import { defineConfig, devices } from '@playwright/test';
import production from './playwright.production.config';

const phones = [
  'Galaxy S8',
  'Galaxy S24',
  'Pixel 7',
  'iPhone SE',
  'iPhone SE (3rd gen)',
  'iPhone 15 Pro Max',
];
export default defineConfig({
  ...production,
  testDir: './device-tests',
  workers: 2,
  projects: phones.map((name) => {
    const { defaultBrowserType: browserName, ...device } = devices[name];
    return {
      name,
      use: {
        ...device,
        browserName,
        ...(browserName === 'chromium'
          ? { channel: process.env['BROWSER_CHANNEL'] || 'chromium' }
          : {}),
      },
    };
  }),
});
