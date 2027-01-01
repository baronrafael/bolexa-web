import { DOCUMENT, inject } from '@angular/core';
import { demoEnabled } from '../demo/mode';
import { MockDatabase } from '../../data-access/mock/mock-database';
import { isOnSale } from '../../data-access/event-availability';
import { coverImage, coverSizes } from '../../shared/ui/event-cover';
import { MockAuth } from '../auth/mock-auth';
import { canPreload } from './purchase-pages';

// Start a single known cover while the router loads the first page.
export function prepareInitialCover() {
  const document = inject(DOCUMENT);
  const path = document.location.pathname;
  const slug = /^\/events\/([^/]+)\/?$/.exec(path)?.[1];
  if ((!slug && (path !== '/' || demoEnabled)) || !canPreload()) return;
  const user = inject(MockAuth).currentUser();
  // Let the personalized carousel select its own image instead of guessing.
  if (!slug && (user.preferredCity || user.interests?.length)) return;

  const events = inject(MockDatabase).state().events;
  const event = slug
    ? events.find((e) => e.slug === slug && isOnSale(e))
    : events.reduce<(typeof events)[number] | undefined>(
        (first, candidate) =>
          isOnSale(candidate) &&
          (!first || Date.parse(candidate.startsAt) < Date.parse(first.startsAt))
            ? candidate
            : first,
        undefined,
      );
  const kind = slug ? 'poster' : 'hero';
  const { srcset } = coverImage(event?.coverImageUrl, kind);
  if (!srcset || document.querySelector('link[data-first-cover]')) return;
  const link = document.createElement('link');
  link.rel = 'preload';
  link.as = 'image';
  link.imageSizes =
    slug && event?.requiresQueue && user.role === 'consumer' ? coverSizes.queue : coverSizes[kind];
  link.imageSrcset = srcset;
  link.fetchPriority = 'high';
  document.head.append(link);
}
