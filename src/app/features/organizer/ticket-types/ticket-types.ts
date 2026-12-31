import {
  afterNextRender,
  ElementRef,
  Injector,
  viewChild,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { eventSales } from '../event-sales';
import { validPrice } from '../../../data-access/event-rules';
import { MockAuth } from '../../../core/auth/mock-auth';
import { organizerLabels } from '../../../core/content/organizer-labels';
import { Currency, EventDetail, TicketType, TicketTypeStatus } from '../../../data-access/models';
import {
  OrganizerRepository,
  SaveTicketTypeInput,
} from '../../../data-access/repositories/organizer-repository';
import { NumberField } from '../../../shared/form-fields/number-field';
import { SelectField, SelectFieldOption } from '../../../shared/form-fields/select-field';
import { TextareaField } from '../../../shared/form-fields/textarea-field';
import { TextField } from '../../../shared/form-fields/text-field';
import { formatMoneyEsVe, formatTicketPrice } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import {
  ActionFeedback,
  ActionFeedbackTone,
} from '../../../shared/ui/action-feedback/action-feedback';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';

interface FeedbackMessage {
  message: string;
  title: string;
  tone: ActionFeedbackTone;
}

interface TicketTypeFormState {
  name: string;
  description: string;
  price: number;
  currency: Currency;
  quantityTotal: number;
  status: TicketTypeStatus;
}

@Component({
  selector: 'app-ticket-types',
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
  imports: [
    EmptyState,
    ErrorState,
    ActionFeedback,
    LoadingState,
    NumberField,
    RouterLink,
    SelectField,
    StatusBadge,
    TextareaField,
    TextField,
  ],
  templateUrl: './ticket-types.html',
  styleUrl: './ticket-types.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TicketTypes {
  private readonly auth = inject(MockAuth);
  private readonly organizerRepository = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = organizerLabels;
  protected readonly currencies: Currency[] = ['USD', 'VES'];
  protected readonly statuses: TicketTypeStatus[] = ['active', 'paused', 'sold_out'];
  protected readonly currencyOptions = computed<SelectFieldOption[]>(() =>
    (this.ticketTypes().length ? [this.ticketTypes()[0].currency] : this.currencies).map(
      (currency) => ({ label: currency, value: currency }),
    ),
  );
  protected readonly statusOptions = computed<SelectFieldOption[]>(() =>
    this.statuses.map((status) => ({
      label: this.labels.shared.statusBadge.ticketType[status],
      value: status,
    })),
  );
  private readonly editor = viewChild<ElementRef<HTMLElement>>('editor');
  private readonly injector = inject(Injector);
  private previousTrigger?: HTMLButtonElement;
  protected readonly loadError = this.pageState.errorMessage;
  protected readonly loading = this.pageState.loading;
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly feedback = signal<FeedbackMessage | null>(null);
  protected readonly notFound = this.pageState.notFound;
  protected readonly eventDetail = signal<EventDetail | null>(null);
  protected readonly editingTicketTypeId = signal<string | null>(null);
  protected readonly form = signal<TicketTypeFormState>(this.emptyForm());
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  protected readonly organizerId = computed(() => this.auth.currentOrganizerId());
  protected readonly ticketTypes = computed(() => this.eventDetail()?.ticketTypes ?? []);
  protected readonly editingTicketType = computed(() => {
    const editingId = this.editingTicketTypeId();

    return editingId
      ? (this.ticketTypes().find((ticketType) => ticketType.id === editingId) ?? null)
      : null;
  });
  protected readonly inventory = computed(() => {
    const detail = this.eventDetail();
    return detail ? eventSales(detail) : null;
  });
  protected readonly fixedSeats = computed(() => {
    const type = this.editingTicketType();
    return Boolean(type?.seatsPerRow && type.quantitySold);
  });
  protected readonly spaceLeft = computed(() => {
    const capacity = this.eventDetail()?.venue.capacity;
    if (capacity == null) return null;
    return (
      capacity - (this.inventory()?.capacity ?? 0) + (this.editingTicketType()?.quantityTotal ?? 0)
    );
  });
  private readonly initial = signal(this.form());
  protected readonly dirty = computed(() => {
    const before = this.initial(),
      now = this.form();
    return (Object.keys(before) as (keyof TicketTypeFormState)[]).some(
      (key) => before[key] !== now[key],
    );
  });
  canLeave() {
    return (
      !this.saving() &&
      (!this.dirty() ||
        window.confirm('Hay cambios sin guardar en esta entrada. ¿Descartarlos y continuar?'))
    );
  }
  protected beforeUnload(event: BeforeUnloadEvent) {
    if (this.dirty() || this.saving()) event.preventDefault();
  }
  protected readonly minimumQuantity = computed(() =>
    Math.max(1, this.editingTicketType()?.quantitySold ?? 0),
  );
  protected readonly formTitle = computed(() =>
    this.editingTicketTypeId()
      ? this.labels.organizerTicketTypes.formTitleEdit
      : this.labels.organizerTicketTypes.formTitleCreate,
  );
  protected readonly isValid = computed(() => {
    const form = this.form();
    return Boolean(
      form.name.trim() &&
      validPrice(form.price) &&
      Number.isSafeInteger(form.quantityTotal) &&
      form.quantityTotal >= this.minimumQuantity() &&
      (this.spaceLeft() === null || form.quantityTotal <= this.spaceLeft()!),
    );
  });

  constructor() {
    effect(() => {
      const organizerId = this.organizerId();
      const eventId = this.eventId();

      if (organizerId && eventId) {
        void this.loadEvent(organizerId, eventId);
      }
    });
  }

  protected updateField<K extends keyof TicketTypeFormState>(
    field: K,
    value: TicketTypeFormState[K],
  ): void {
    this.feedback.set(null);
    this.form.update((form) => ({ ...form, [field]: value }));
  }

  protected hasFieldError(
    field: keyof Pick<TicketTypeFormState, 'name' | 'price' | 'quantityTotal'>,
  ): boolean {
    if (!this.submitted()) {
      return false;
    }

    const form = this.form();

    if (field === 'name') {
      return !form.name.trim();
    }

    if (field === 'price') {
      return !validPrice(form.price);
    }

    return (
      !Number.isSafeInteger(form.quantityTotal) ||
      form.quantityTotal < this.minimumQuantity() ||
      form.quantityTotal > (this.spaceLeft() ?? Infinity)
    );
  }

  protected retry() {
    const organizer = this.organizerId(),
      event = this.eventId();
    if (organizer && event) void this.loadEvent(organizer, event);
  }
  protected focusForm() {
    afterNextRender(
      () => {
        const heading = this.editor()?.nativeElement;
        heading?.focus({ preventScroll: true });
        heading?.scrollIntoView?.({ block: 'start' });
      },
      { injector: this.injector },
    );
  }
  protected edit(ticketType: TicketType, trigger: HTMLButtonElement): void {
    if (ticketType.id === this.editingTicketTypeId()) {
      this.focusForm();
      return;
    }
    if (!this.canLeave()) return;
    this.previousTrigger = trigger;
    this.focusForm();
    this.editingTicketTypeId.set(ticketType.id);
    this.submitted.set(false);
    this.feedback.set(null);
    this.form.set({
      name: ticketType.name,
      description: ticketType.description ?? '',
      price: ticketType.price,
      currency: ticketType.currency,
      quantityTotal: ticketType.quantityTotal,
      status: ticketType.status,
    });
    this.initial.set(this.form());
  }

  protected cancelEdit(restoreFocus = false): void {
    if (restoreFocus) {
      this.feedback.set(null);
      this.previousTrigger?.focus();
    }
    this.previousTrigger = undefined;
    this.editingTicketTypeId.set(null);
    this.submitted.set(false);
    this.form.set(this.emptyForm());
    this.initial.set(this.form());
  }

  protected available(ticketType: TicketType): number {
    return Math.max(ticketType.quantityTotal - ticketType.quantitySold, 0);
  }

  protected readonly buyerCost = formatTicketPrice;
  protected revenue(ticketType: TicketType): string {
    return this.formatMoney(ticketType.paidRevenue ?? 0, ticketType.currency);
  }

  protected readonly formatMoney = formatMoneyEsVe;
  protected readonly buyerPrice = computed(() =>
    validPrice(this.form().price) ? formatTicketPrice(this.form()) : null,
  );

  protected async save(): Promise<void> {
    this.submitted.set(true);

    if (this.saving()) return;
    if (!this.isValid()) {
      this.focusForm();
      return;
    }

    const organizerId = this.organizerId();
    const eventId = this.eventId();

    if (!organizerId || !eventId) {
      return;
    }

    this.saving.set(true);
    this.feedback.set(null);

    try {
      const editingId = this.editingTicketTypeId();
      const input = this.toSaveInput();
      const eventDetail = editingId
        ? await this.organizerRepository.updateTicketType(
            organizerId,
            eventId,
            editingId,
            input,
            this.initial(),
          )
        : await this.organizerRepository.createTicketType(organizerId, eventId, input);

      if (eventId !== this.eventId()) return;
      this.eventDetail.set(eventDetail);
      this.cancelEdit();
      this.feedback.set({
        message: editingId
          ? this.labels.actionFeedback.ticketTypeUpdated.message
          : this.labels.actionFeedback.ticketTypeCreated.message,
        title: editingId
          ? this.labels.actionFeedback.ticketTypeUpdated.title
          : this.labels.actionFeedback.ticketTypeCreated.title,
        tone: 'success',
      });
    } catch (error) {
      if (eventId !== this.eventId()) return;
      this.feedback.set({
        message:
          error instanceof Error ? error.message : this.labels.actionFeedback.saveFailed.message,
        title: this.labels.actionFeedback.saveFailed.title,
        tone: 'error',
      });
    } finally {
      this.saving.set(false);
      if (eventId === this.eventId()) this.focusForm();
    }
  }

  private async loadEvent(organizerId: string, eventId: string): Promise<void> {
    const requestId = this.pageState.start();
    this.feedback.set(null);

    try {
      const eventDetail = await this.organizerRepository.getEvent(organizerId, eventId);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.eventDetail.set(eventDetail);
      this.pageState.setNotFound(requestId, !eventDetail);
      this.cancelEdit();
    } catch {
      this.pageState.setError(
        requestId,
        'Vuelve a intentarlo para consultar el inventario del evento.',
      );
    } finally {
      this.pageState.finish(requestId);
    }
  }

  private toSaveInput(): SaveTicketTypeInput {
    const form = this.form();

    return {
      name: form.name.trim(),
      description: form.description.trim(),
      price: form.price,
      currency: form.currency,
      quantityTotal: form.quantityTotal,
      status: form.status,
    };
  }

  private emptyForm(): TicketTypeFormState {
    return {
      name: '',
      description: '',
      price: 0,
      currency: this.eventDetail()?.ticketTypes[0]?.currency ?? 'USD',
      quantityTotal: 100,
      status: 'active',
    };
  }
}
