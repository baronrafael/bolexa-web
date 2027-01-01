import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

import { demoEnabled } from './app/core/demo/mode';
import { restoreDemo } from './app/data-access/mock/demo-storage';

const startupDocument = document;
(demoEnabled ? restoreDemo() : Promise.resolve())
  .then(() => bootstrapApplication(App, appConfig))
  .then(async (app) => {
    await app.whenStable();
    document.querySelector('.startup')?.remove();
  })
  .catch((err) => {
    console.error(err);
    startupDocument.dispatchEvent(new Event('bolexa:load-error'));
  });
