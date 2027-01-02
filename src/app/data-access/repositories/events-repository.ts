import { isOnSale } from '../event-availability';
import { computed, inject, Injectable } from '@angular/core';
import { Event, EventDetail, EventFilters, TicketType } from '../models';
import { MockDatabase } from '../mock/mock-database';
import { clone, mockReadDelay } from '../mock/mock-helpers';
import { normalizeSearch } from '../../shared/formatting/formatters';

@Injectable({
  providedIn: 'root',
})
export class EventsRepository {
  private readonly database = inject(MockDatabase);

  readonly paidQuantities = computed<ReadonlyMap<string, number>>(
    () => this.database.paidSales().quantities,
  );

  async listEvents(filters: EventFilters = {}): Promise<EventDetail[]> {
    await mockReadDelay();
    return this.catalogSnapshot(filters);
  }

  // The local store is ready before bootstrapping. Consumers with immediate
  // access can render the same catalog without a separate loading frame.
  catalogSnapshot(filters: EventFilters = {}): EventDetail[] {
    const state = this.database.state();
    const query = filters.query ? normalizeSearch(filters.query) : undefined;

    const venues = new Map(state.venues.map((venue) => [venue.id, venue]));
    const organizers = new Map(state.organizers.map((organizer) => [organizer.id, organizer]));
    const typesByEvent = new Map<string, TicketType[]>();
    for (const type of state.ticketTypes) {
      const types = typesByEvent.get(type.eventId);
      if (types) types.push(type);
      else typesByEvent.set(type.eventId, [type]);
    }

    const events = state.events
      .filter(isOnSale)
      .filter((event) => !filters.category || event.category === filters.category)
      .filter((event) => {
        const venue = venues.get(event.venueId);

        return !filters.city || venue?.city === filters.city;
      })
      .filter(
        (event) => !query || normalizeSearch(`${event.title} ${event.description}`).includes(query),
      )
      .sort((first, second) => Date.parse(first.startsAt) - Date.parse(second.startsAt));

    return events.map((event) =>
      this.buildDetail(
        event,
        organizers.get(event.organizerId),
        venues.get(event.venueId),
        typesByEvent.get(event.id) ?? [],
      ),
    );
  }

  async getFeaturedEvents(limit = 3): Promise<EventDetail[]> {
    const events = await this.listEvents();

    return events.slice(0, limit);
  }

  async getEventBySlug(slug: string): Promise<EventDetail | null> {
    await mockReadDelay();
    return this.snapshotBySlug(slug);
  }

  snapshotBySlug(slug: string): EventDetail | null {
    const event = this.database
      .state()
      .events.find((candidate) => candidate.slug === slug && isOnSale(candidate));

    return event ? this.toEventDetail(event) : null;
  }

  async getEventById(eventId: string): Promise<EventDetail | null> {
    await mockReadDelay();

    const event = this.database.state().events.find((candidate) => candidate.id === eventId);

    return event ? this.toEventDetail(event) : null;
  }

  async getTicketTypes(eventId: string): Promise<TicketType[]> {
    await mockReadDelay();

    return this.database
      .state()
      .ticketTypes.filter((ticketType) => ticketType.eventId === eventId)
      .map((ticketType) => clone(ticketType));
  }

  toEventDetail(event: Event): EventDetail {
    const state = this.database.state();
    const organizer = state.organizers.find((candidate) => candidate.id === event.organizerId);
    const venue = state.venues.find((candidate) => candidate.id === event.venueId);
    const ticketTypes = state.ticketTypes.filter((ticketType) => ticketType.eventId === event.id);

    return this.buildDetail(event, organizer, venue, ticketTypes);
  }

  private buildDetail(
    event: Event,
    organizer: EventDetail['organizer'] | undefined,
    venue: EventDetail['venue'] | undefined,
    ticketTypes: TicketType[],
  ): EventDetail {
    if (!organizer || !venue) {
      throw new Error(`Mock event ${event.id} has invalid relationships.`);
    }

    return clone({ event, organizer, venue, ticketTypes });
  }
}
