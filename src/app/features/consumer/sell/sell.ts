import { sellLabels } from '../../../core/content/sell-labels';
import { ChangeDetectionStrategy, Component, computed, inject, resource } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DemoNavigation } from '../../../core/auth/demo-navigation';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { EventsRepository } from '../../../data-access/repositories/events-repository';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { EventCover } from '../../../shared/ui/event-cover';
import { paymentOptions } from '../buyer-details';

@Component({
  selector: 'app-sell',
  imports: [RouterLink, EventCover],
  templateUrl: './sell.html',
  styleUrl: './sell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Sell {
  private readonly auth = inject(MockAuth);
  private readonly navigation = inject(DemoNavigation);
  private readonly events = inject(EventsRepository);
  private readonly featured = resource({ loader: () => this.events.getFeaturedEvents(1) });
  protected readonly example = computed(() => {
    const first = this.featured.hasValue() ? this.featured.value()[0] : null;
    if (!first) return null;
    const { event, venue } = first;
    return {
      title: event.title,
      slug: event.slug,
      cover: event.coverImageUrl,
      venue: venue.name,
      city: venue.city,
      date: formatDateEsVe(event.startsAt, { dateStyle: 'medium', timeStyle: 'short' }),
    };
  });
  protected readonly labels = sellLabels;
  protected readonly payments = paymentOptions.map(
    (method) => appLabels.checkout.paymentMethods[method],
  );
  protected readonly organizer = computed(() =>
    !this.auth.demo
      ? undefined
      : this.auth.hasRole('organizer')
        ? this.auth.currentUser()
        : this.auth.demoUsers().find((user) => user.role === 'organizer'),
  );
  protected open(destination: 'events/new' | 'dashboard') {
    const user = this.organizer();
    if (!user) return;
    if (
      !this.auth.hasRole('organizer') &&
      !window.confirm('¿Cambiar al rol de organizador en esta pestaña?')
    )
      return;
    void this.navigation.go(user.id, '/organizer/' + destination);
  }
}
