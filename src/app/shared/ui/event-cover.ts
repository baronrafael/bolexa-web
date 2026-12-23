import { computed, Directive, input, linkedSignal } from '@angular/core';

const fallback = '/event-cover.svg';

@Directive({
  selector: 'img[appEventCover]',
  host: {
    '[attr.srcset]': 'failed() ? null : sources()',
    '[src]': 'image()',
    '(error)': 'failed.set(true)',
  },
})
export class EventCover {
  readonly url = input.required<string | undefined>({ alias: 'appEventCover' });
  readonly sources = input<string | null>(null, { alias: 'coverSources' });
  protected readonly failed = linkedSignal({ source: this.url, computation: () => false });
  protected readonly image = computed(() => (this.failed() ? fallback : this.url() || fallback));
}
