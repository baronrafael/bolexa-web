import { watchScanEvent } from '../watch-scan-event';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  viewChild,
  afterNextRender,
  Injector,
  ElementRef,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { scannerLabels } from '../../../core/content/scanner-labels';
import { Attendee, ScanResult, ScannerEventSummary } from '../../../data-access/models';
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { normalizeSearch } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import {
  ActionFeedback,
  ActionFeedbackTone,
} from '../../../shared/ui/action-feedback/action-feedback';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { ScanResultPanel } from '../../../shared/ui/scan-result-panel/scan-result-panel';
import { ScanEventHeading } from '../scan-event-heading';
import { SearchInput } from '../../../shared/ui/search-input/search-input';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';

interface FeedbackMessage {
  message: string;
  title: string;
  tone: ActionFeedbackTone;
}

@Component({
  selector: 'app-attendees',
  imports: [
    ActionFeedback,
    EmptyState,
    ErrorState,
    LoadingState,
    RouterLink,
    ScanResultPanel,
    ScanEventHeading,
    SearchInput,
    StatusBadge,
  ],
  templateUrl: './attendees.html',
  styleUrl: './attendees.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Attendees {
  private readonly auth = inject(MockAuth);
  private readonly route = inject(ActivatedRoute);
  private readonly scannerRepository = inject(ScannerRepository);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = scannerLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly validating = signal(false);
  protected readonly checkingIn = signal(false);
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly feedback = signal<FeedbackMessage | null>(null);
  protected readonly eventSummary = signal<ScannerEventSummary | null>(null);
  protected readonly attendees = signal<Attendee[]>([]);
  protected readonly searchQuery = signal('');
  protected readonly selectedTicketId = signal<string | null>(null);
  protected readonly currentResult = signal<ScanResult | null>(null);
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  private readonly injector = inject(Injector);
  private focusSelection(): void {
    afterNextRender(
      () => {
        if (!this.selectedTicketId()) return;
        const panel = this.selection()?.nativeElement;
        panel?.focus({ preventScroll: true });
        panel?.scrollIntoView?.({ block: 'nearest' });
      },
      { injector: this.injector },
    );
  }
  private readonly selection = viewChild<ElementRef<HTMLElement>>('selection');
  private generation = 0;
  protected readonly pendingOnly = signal(false);
  protected clearSelection() {
    this.generation++;
    this.selectedTicketId.set(null);
    this.currentResult.set(null);
    this.feedback.set(null);
    this.validating.set(false);
    this.checkingIn.set(false);
  }
  private readonly indexed = computed(() =>
    this.attendees().map((attendee) => {
      const { ticket, order, ticketType } = attendee;
      return {
        attendee,
        text: normalizeSearch(
          [
            ticket.id,
            ticket.holderName,
            ticket.holderEmail,
            ticket.qrCode,
            order.id,
            ticketType.name,
            ticket.seat,
          ].join(' '),
        ),
      };
    }),
  );
  protected readonly limit = signal(30);
  protected readonly filteredAttendees = computed(() => {
    const words = normalizeSearch(this.searchQuery()).split(/\s+/).filter(Boolean);
    const pending = this.pendingOnly();
    return this.indexed()
      .filter(
        ({ attendee, text }) =>
          (!pending || (attendee.ticket.status === 'valid' && attendee.order.status === 'paid')) &&
          words.every((word) => text.includes(word)),
      )
      .map((row) => row.attendee);
  });
  protected readonly visibleAttendees = computed(() =>
    this.filteredAttendees().slice(0, this.limit()),
  );
  protected showMore() {
    this.limit.update((n) => n + 30);
  }
  protected validateMatch() {
    const matches = this.filteredAttendees();
    if (
      !this.searchQuery().trim() ||
      matches.length !== 1 ||
      this.validating() ||
      this.checkingIn() ||
      this.selectedTicketId()
    )
      return;
    this.select(matches[0]);
    void this.validateSelected();
  }
  protected returnToSearch(search: HTMLElement) {
    this.clearSelection();
    const field = search.querySelector('input[type=search]');
    if (field instanceof HTMLInputElement) {
      field.focus();
      field.select();
    }
  }
  protected readonly selectedAttendee = computed(() => {
    const selectedTicketId = this.selectedTicketId();

    return selectedTicketId
      ? (this.attendees().find((attendee) => attendee.ticket.id === selectedTicketId) ?? null)
      : null;
  });
  protected readonly canCheckIn = computed(
    () =>
      this.currentResult()?.status === 'accepted' &&
      !this.currentResult()?.checkedInAt &&
      this.currentResult()?.ticket?.id === this.selectedTicketId(),
  );

  constructor() {
    effect(() => {
      const eventId = this.eventId();

      if (eventId) {
        this.clearSelection();
        this.pendingOnly.set(false);
        this.searchQuery.set('');
        this.limit.set(30);
      }
    });
    watchScanEvent(this.eventId, (id) => {
      if (!this.checkingIn())
        this.currentResult.update((result) => this.scannerRepository.recheckPending(id, result));
      void this.loadData(id, this.eventSummary()?.event.id !== id || this.loading());
    });
  }

  protected select(attendee: Attendee): void {
    if (this.checkingIn()) return;
    this.clearSelection();
    this.selectedTicketId.set(attendee.ticket.id);
    this.focusSelection();
  }

  protected async validateSelected(): Promise<void> {
    const eventId = this.eventId();
    const attendee = this.selectedAttendee();

    if (!eventId || !attendee?.ticket.qrCode || this.validating() || this.checkingIn()) {
      return;
    }

    const generation = this.generation;
    this.validating.set(true);
    this.feedback.set(null);

    try {
      const result = await this.scannerRepository.validateTicket(eventId, attendee.ticket.qrCode);
      if (generation === this.generation) {
        this.currentResult.set(result);
        this.focusSelection();
      }
    } catch {
      if (generation !== this.generation) return;
      this.feedback.set({
        message: this.labels.scannerAttendees.operationError,
        title: this.labels.actionFeedback.operationFailed.title,
        tone: 'error',
      });
    } finally {
      if (generation === this.generation) this.validating.set(false);
    }
  }

  protected async checkInSelected(): Promise<void> {
    const eventId = this.eventId();
    const validatedTicket = this.currentResult()?.ticket;
    const scannerUserId = this.auth.currentScannerUserId();

    if (!eventId || !validatedTicket || !scannerUserId || !this.canCheckIn() || this.checkingIn()) {
      return;
    }

    const generation = this.generation;
    this.checkingIn.set(true);
    this.feedback.set(null);

    try {
      const result = await this.scannerRepository.checkIn(
        eventId,
        validatedTicket.qrCode,
        scannerUserId,
      );
      if (generation !== this.generation) return;
      this.currentResult.set(result);
      if (result.status === 'accepted' && !this.scannerRepository.persisted())
        this.feedback.set({
          title: 'Guardado solo en esta pestaña',
          message: 'No se pudo guardar el ingreso en el navegador.',
          tone: 'error',
        });
      this.focusSelection();
    } catch {
      if (generation !== this.generation) return;
      this.feedback.set({
        message: this.labels.scannerAttendees.operationError,
        title: this.labels.actionFeedback.operationFailed.title,
        tone: 'error',
      });
    } finally {
      if (generation === this.generation) this.checkingIn.set(false);
    }
  }

  protected retryLoad(): void {
    const eventId = this.eventId();

    if (eventId) {
      void this.loadData(eventId);
    }
  }

  private async loadData(eventId: string, showLoading = true): Promise<void> {
    const requestId = this.pageState.start(showLoading);
    if (showLoading) {
      this.feedback.set(null);
    }

    try {
      const [eventSummary, attendees] = await Promise.all([
        this.scannerRepository.getEventSummary(eventId),
        this.scannerRepository.listAttendees(eventId),
      ]);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.eventSummary.set(eventSummary);
      this.attendees.set(
        attendees.sort((first, second) =>
          first.ticket.holderName.localeCompare(second.ticket.holderName),
        ),
      );
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        this.eventSummary.set(null);
        this.attendees.set([]);
        this.pageState.setError(requestId, this.labels.scannerAttendees.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId, showLoading);
    }
  }
}
