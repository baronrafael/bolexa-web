import { defineConfig } from '@playwright/test';
import production from './playwright.production.config';

export default defineConfig({
  ...production,
  testDir: './visual-tests',
  snapshotPathTemplate: '{testDir}/baseline/{platform}/{projectName}/{arg}{ext}',
  updateSnapshots: 'none',
  workers: 2,
  use: {
    ...production.use,
    timezoneId: 'America/Caracas',
    contextOptions: { reducedMotion: 'reduce' },
    colorScheme: 'dark',
  },
  expect: {
    ...production.expect,
    toHaveScreenshot: {
      animations: 'disabled',
      caret: 'hide',
      scale: 'css',
      threshold: 0.12,
      maxDiffPixels: 0,
    },
  },
  projects: production.projects!.filter((project) => ['mobile', 'desktop'].includes(project.name!)),
});
