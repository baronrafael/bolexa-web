import {
  ApplicationConfig,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  withEnabledBlockingInitialNavigation,
  withNavigationErrorHandler,
} from '@angular/router';
import { prepareInitialCover } from './core/navigation/initial-cover';

import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideAppInitializer(prepareInitialCover),
    provideRouter(
      routes,
      withEnabledBlockingInitialNavigation(),
      withNavigationErrorHandler(({ url }) => {
        window.dispatchEvent(new CustomEvent('bolexa:load-error', { detail: url }));
      }),
    ),
  ],
};
