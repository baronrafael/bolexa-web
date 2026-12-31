import {
  ApplicationConfig,
  DOCUMENT,
  inject,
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
        // A canceled import from the previous page can reject after a new
        // document has taken over the tab. Notify only the app that started it.
        inject(DOCUMENT).dispatchEvent(new CustomEvent('bolexa:load-error', { detail: url }));
      }),
    ),
  ],
};
