import { computed, Directive, input, linkedSignal } from '@angular/core';
import { coverImage, type CoverKind } from './cover-sources';
export { bundledCover, coverImage, coverSizes } from './cover-sources';

@Directive({
  selector: 'img[appEventCover]',
  host: {
    referrerpolicy: 'no-referrer',
    '[attr.srcset]': 'image().srcset',
    '[src]': 'image().src',
    '[class.cover-right]': 'image().focusRight',
    '(error)': 'failed.set(true)',
  },
})
export class EventCover {
  readonly url = input.required<string | undefined>({ alias: 'appEventCover' });
  readonly coverSize = input<CoverKind>('poster');
  protected readonly failed = linkedSignal({ source: this.url, computation: () => false });
  protected readonly image = computed(() =>
    coverImage(this.failed() ? undefined : this.url(), this.coverSize()),
  );
}
