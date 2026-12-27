import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig)
  .then(async (app) => {
    await app.whenStable();
    document.querySelector('.startup')?.remove();
  })
  .catch((err) => {
    console.error(err);
    window.dispatchEvent(new Event('bolexa:load-error'));
  });
