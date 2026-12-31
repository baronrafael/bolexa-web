import { defineConfig } from '@playwright/test';
import development from './playwright.config';

const baseURL = 'http://127.0.0.1:4355';
const { channel, ...shared } = development.use!;
const layouts = development.projects!;
const layout = (name: string) => layouts.find((project) => project.name === name)!.use;

export default defineConfig({
  ...development,
  use: { ...shared, baseURL, actionTimeout: 15000 },
  expect: { timeout: 12000 },
  workers: 4,
  retries: 0,
  webServer: { command: 'node scripts/static-server.mjs', url: baseURL },
  projects: [
    ...layouts.map((project) => ({ ...project, use: { ...project.use, channel } })),
    {
      name: 'webkit-mobile',
      use: { ...layout('mobile'), browserName: 'webkit', deviceScaleFactor: 2 },
    },
    {
      name: 'firefox-desktop',
      use: { ...layout('desktop'), browserName: 'firefox' },
    },
  ],
});
