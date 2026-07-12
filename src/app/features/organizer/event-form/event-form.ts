import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { Currency, EventCategory, EventStatus, Venue } from '../../../data-access/models';
import {
  OrganizerRepository,
  SaveOrganizerEventInput,
  SaveTicketTypeInput,
} from '../../../data-access/repositories/organizer-repository';
import {
  NumberField,
  SelectField,
  SelectFieldOption,
  TextareaField,
  TextField,
} from '../../../shared/form-fields';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, LoadingState } from '../../../shared/ui';

interface EventFormState {
  title: string;
  category: EventCategory;
  description: string;
  venueId: string;
  startsAt: string;
  coverImageUrl: string;
  status: Extract<EventStatus, 'draft' | 'published'>;
  initialTicketName: string;
  initialTicketPrice: number;
  initialTicketCurrency: Currency;
  initialTicketQuantityTotal: number;
}

@Component({
  selector: 'app-event-form',
  imports: [
    EmptyState,
    LoadingState,
    NumberField,
    RouterLink,
    SelectField,
    TextareaField,
    TextField,
  ],
  templateUrl: './event-form.html',
  styleUrl: './event-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventForm {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = appLabels;
  protected readonly categories: EventCategory[] = [
    'concert',
    'sports',
    'running',
    'theater',
    'conference',
    'party',
    'festival',
    'other',
  ];
  protected readonly statuses: Array<Extract<EventStatus, 'draft' | 'published'>> = [
    'draft',
    'published',
  ];
  protected readonly currencies: Currency[] = ['USD', 'VES'];
  protected readonly venues = signal<Venue[]>([]);
  protected readonly categoryOptions = computed<SelectFieldOption[]>(() =>
    this.categories.map((category) => ({
      label: this.labels.shared.eventCard.categories[category],
      value: category,
    })),
  );
  protected readonly statusOptions = computed<SelectFieldOption[]>(() =>
    this.statuses.map((status) => ({
      label: this.labels.organizerEventForm.statuses[status],
      value: status,
    })),
  );
  protected readonly currencyOptions = computed<SelectFieldOption[]>(() =>
    this.currencies.map((currency) => ({ label: currency, value: currency })),
  );
  protected readonly venueOptions = computed<SelectFieldOption[]>(() =>
    this.venues().map((venue) => ({
      label: `${venue.name} · ${venue.city}`,
      value: venue.id,
    })),
  );
  protected readonly loading = this.pageState.loading;
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly notFound = this.pageState.notFound;
  protected readonly form = signal<EventFormState>(this.emptyForm());
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  protected readonly isEdit = computed(() => Boolean(this.eventId()));
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());
  protected readonly eyebrow = computed(() =>
    this.isEdit()
      ? this.labels.organizerEventForm.editEyebrow
      : this.labels.organizerEventForm.createEyebrow,
  );
  protected readonly title = computed(() =>
    this.isEdit()
      ? this.labels.organizerEventForm.editTitle
      : this.labels.organizerEventForm.createTitle,
  );
  protected readonly isValid = computed(() => {
    const form = this.form();
    const eventFieldsAreValid = Boolean(
      form.title.trim() && form.description.trim() && form.venueId && form.startsAt,
    );

    return (
      eventFieldsAreValid &&
      (this.isEdit() || !this.initialTicketRequired() || this.initialTicketIsValid())
    );
  });
  protected readonly initialTicketRequired = computed(
    () => !this.isEdit() && this.form().status === 'published',
  );
  protected readonly initialTicketIsValid = computed(() => {
    const form = this.form();

    return Boolean(
      form.initialTicketName.trim() &&
      Number.isFinite(form.initialTicketPrice) &&
      form.initialTicketPrice >= 0 &&
      Number.isInteger(form.initialTicketQuantityTotal) &&
      form.initialTicketQuantityTotal >= 0,
    );
  });

  constructor() {
    effect(() => {
      const organizerId = this.organizerId();
      const eventId = this.eventId();

      if (organizerId) {
        void this.loadForm(organizerId, eventId);
      }
    });
  }

  protected updateField<K extends keyof EventFormState>(field: K, value: EventFormState[K]): void {
    this.form.update((form) => ({ ...form, [field]: value }));
  }

  protected hasFieldError(
    field: keyof Pick<EventFormState, 'title' | 'description' | 'venueId' | 'startsAt'>,
  ): boolean {
    return this.submitted() && !String(this.form()[field]).trim();
  }

  protected hasInitialTicketFieldError(
    field: keyof Pick<
      EventFormState,
      'initialTicketName' | 'initialTicketPrice' | 'initialTicketQuantityTotal'
    >,
  ): boolean {
    if (!this.submitted() || !this.initialTicketRequired()) {
      return false;
    }

    const form = this.form();

    if (field === 'initialTicketName') {
      return !form.initialTicketName.trim();
    }

    if (field === 'initialTicketPrice') {
      return !Number.isFinite(form.initialTicketPrice) || form.initialTicketPrice < 0;
    }

    return (
      !Number.isInteger(form.initialTicketQuantityTotal) || form.initialTicketQuantityTotal < 0
    );
  }

  protected async save(): Promise<void> {
    this.submitted.set(true);

    if (!this.isValid() || this.saving()) {
      return;
    }

    const organizerId = this.organizerId();

    if (!organizerId) {
      return;
    }

    this.saving.set(true);

    try {
      const input = this.toSaveInput();
      const eventId = this.eventId();

      if (eventId) {
        await this.organizerRepository.updateEvent(organizerId, eventId, input);
        await this.router.navigateByUrl('/organizer/events');
      } else {
        const createdEvent = await this.organizerRepository.createEvent(organizerId, input);

        if (this.initialTicketIsValid()) {
          await this.organizerRepository.createTicketType(
            organizerId,
            createdEvent.event.id,
            this.toInitialTicketInput(),
          );
        }

        await this.router.navigate(['/organizer/events', createdEvent.event.id, 'ticket-types']);
      }
    } finally {
      this.saving.set(false);
    }
  }

  private async loadForm(organizerId: string, eventId: string | null): Promise<void> {
    const requestId = this.pageState.start();
    this.submitted.set(false);

    try {
      const venues = await this.organizerRepository.listVenues();

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.venues.set(venues);

      if (!eventId) {
        this.form.set({ ...this.emptyForm(), venueId: venues[0]?.id ?? '' });
        return;
      }

      const eventDetail = await this.organizerRepository.getEvent(organizerId, eventId);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      if (!eventDetail) {
        this.pageState.setNotFound(requestId);
        this.form.set({ ...this.emptyForm(), venueId: venues[0]?.id ?? '' });
        return;
      }

      this.form.set({
        title: eventDetail.event.title,
        category: eventDetail.event.category,
        description: eventDetail.event.description,
        venueId: eventDetail.event.venueId,
        startsAt: this.toDateTimeLocal(eventDetail.event.startsAt),
        coverImageUrl: eventDetail.event.coverImageUrl ?? '',
        status: eventDetail.event.status === 'published' ? 'published' : 'draft',
        initialTicketName: '',
        initialTicketPrice: 0,
        initialTicketCurrency: 'USD',
        initialTicketQuantityTotal: 0,
      });
    } finally {
      this.pageState.finish(requestId);
    }
  }

  private toSaveInput(): SaveOrganizerEventInput {
    const form = this.form();

    return {
      title: form.title.trim(),
      category: form.category,
      description: form.description.trim(),
      venueId: form.venueId,
      startsAt: new Date(form.startsAt).toISOString(),
      coverImageUrl: form.coverImageUrl.trim(),
      status: form.status,
    };
  }

  private toInitialTicketInput(): SaveTicketTypeInput {
    const form = this.form();

    return {
      name: form.initialTicketName.trim(),
      price: form.initialTicketPrice,
      currency: form.initialTicketCurrency,
      quantityTotal: form.initialTicketQuantityTotal,
      status: 'active',
    };
  }

  private emptyForm(): EventFormState {
    return {
      title: '',
      category: 'concert',
      description: '',
      venueId: '',
      startsAt: this.toDateTimeLocal(new Date().toISOString()),
      coverImageUrl: '',
      status: 'draft',
      initialTicketName: 'General',
      initialTicketPrice: 0,
      initialTicketCurrency: 'USD',
      initialTicketQuantityTotal: 100,
    };
  }

  private toDateTimeLocal(value: string): string {
    const date = new Date(value);
    const timezoneOffset = date.getTimezoneOffset() * 60_000;

    return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 16);
  }
}
