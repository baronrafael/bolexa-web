import { computed, Directive, input, linkedSignal } from '@angular/core';
import { demoCovers } from '../../data-access/mock/demo-covers';
import { coverImage, type CoverKind } from './cover-sources';
export { bundledCover, coverImage, coverSizes } from './cover-sources';

@Directive({
  selector: 'img[appEventCover]',
  host: {
    referrerpolicy: 'no-referrer',
    '[attr.srcset]': 'image().srcset',
    '[src]': 'image().src',
    '[class.cover-right]': 'image().focusRight',
    '(error)': 'failures.update(nextFailure)',
  },
})
export class EventCover {
  readonly url = input.required<string | undefined>({ alias: 'appEventCover' });
  readonly coverSize = input<CoverKind>('poster');
  protected readonly failures = linkedSignal({ source: this.url, computation: () => 0 });
  protected readonly nextFailure = (attempt: number) => Math.min(2, attempt + 1);
  protected readonly image = computed(() => {
    const failures = this.failures();
    if (
      failures === 1 &&
      this.coverSize() === 'poster' &&
      this.url() === demoCovers['caracas-music-fest']
    ) {
      return { src: '/covers/caracas-music-fest-768.webp', srcset: null, focusRight: false };
    }
    return coverImage(failures ? undefined : this.url(), this.coverSize());
  });
}
