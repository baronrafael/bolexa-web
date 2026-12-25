import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import {
  provideRouter,
  Router,
  withEnabledBlockingInitialNavigation,
  withViewTransitions,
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
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated({ transition, from, to }) {
          const current = from.firstChild;
          const next = to.firstChild;
          const navigation = inject(Router).currentNavigation();
          // Keep quantity changes, filter updates and profile switches instantaneous.
          if (
            current?.routeConfig?.path !== '' ||
            next?.routeConfig !== current.routeConfig ||
            current.firstChild?.routeConfig === next.firstChild?.routeConfig ||
            navigation?.extras.info ||
            matchMedia('(prefers-reduced-motion: reduce)').matches
          )
            transition.skipTransition();
        },
      }),
    ),
  ],
};
