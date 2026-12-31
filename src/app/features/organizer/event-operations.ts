import { computed, effect, inject, signal, untracked } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { MockAuth } from '../../core/auth/mock-auth';
import { organizerLabels } from '../../core/content/organizer-labels';
import { Attendee, EventDetail } from '../../data-access/models';
import {
  OrganizerOrder,
  OrganizerRepository,
} from '../../data-access/repositories/organizer-repository';
import { createAsyncPageState } from '../../shared/state/async-page-state';

// Only reports need both lists. Switching sections must never expose a previous event's data.
export function injectEventOperations(include: 'orders' | 'attendees' | 'both') {
  const auth = inject(MockAuth);
  const repository = inject(OrganizerRepository);
  const params = toSignal(inject(ActivatedRoute).paramMap);
  const eventId = computed(() => params()?.get('eventId') ?? null);
  const organizerId = computed(() => auth.currentOrganizerId());
  const state = createAsyncPageState();
  const detail = signal<EventDetail | null>(null);
  const orders = signal<OrganizerOrder[]>([]);
  const attendees = signal<Attendee[]>([]);
  const refresh = signal(0);
  const revision = computed(() => {
    const owner = organizerId(),
      id = eventId();
    return include === 'orders' && owner && id ? repository.orderRevision(owner, id) : '';
  });
  effect(() => {
    const owner = organizerId(),
      id = eventId();
    refresh();
    revision();
    if (owner && id) untracked(() => void load(owner, id));
  });
  async function load(owner: string, id: string) {
    const request = state.start();
    try {
      const [event, sales, guests] = await Promise.all([
        repository.getEvent(owner, id),
        include === 'attendees' ? [] : repository.listEventOrders(owner, id),
        include === 'orders' ? [] : repository.listEventAttendees(owner, id),
      ]);
      if (!state.isCurrent(request)) return;
      state.setNotFound(request, !event);
      detail.set(event);
      orders.set(sales);
      attendees.set(guests);
    } catch {
      state.setError(request, organizerLabels.organizerEventDetail.errorDescription);
    } finally {
      state.finish(request);
    }
  }
  return {
    eventId,
    organizerId,
    detail: detail.asReadonly(),
    orders,
    attendees: attendees.asReadonly(),
    loading: state.loading,
    notFound: state.notFound,
    errorMessage: state.errorMessage,
    retry: () => refresh.update((n) => n + 1),
  };
}
