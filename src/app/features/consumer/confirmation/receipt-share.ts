import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { publicOrigin } from '../../../core/content/public-metadata';
import type { Event } from '../../../data-access/models';
import { isOnSale } from '../../../data-access/event-availability';

@Component({
  selector: 'app-receipt-share',
  imports: [RouterLink],
  templateUrl: './receipt-share.html',
  styleUrl: './receipt-actions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceiptShare {
  readonly event = input<Event>();
  protected readonly url = computed(() => {
    const event = this.event();
    return event && isOnSale(event) && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(event.slug)
      ? publicOrigin + '/events/' + event.slug + '/'
      : '';
  });
  protected readonly feedback = linkedSignal<string, 'copied' | 'manual' | null>({
    source: this.url,
    computation: () => null,
  });
  protected async share() {
    const url = this.url();
    if (!url) return;
    this.feedback.set(null);
    if (navigator.share) {
      try {
        await navigator.share({ title: this.event()?.title, url });
        return;
      } catch (error) {
        if ((error as Error)?.name === 'AbortError') return;
      }
    }
    if (this.url() !== url) return;
    try {
      await navigator.clipboard.writeText(url);
      if (this.url() === url) this.feedback.set('copied');
    } catch {
      if (this.url() === url) this.feedback.set('manual');
    }
  }
}
