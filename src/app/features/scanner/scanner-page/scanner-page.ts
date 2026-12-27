import { watchScanEvent } from '../watch-scan-event';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { AdmissionProgress } from '../admission-progress/admission-progress';
import { ScanEventHeading } from '../scan-event-heading';
import { QrReader } from './qr-reader';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  ElementRef,
  viewChild,
  afterNextRender,
  Injector,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { scannerLabels } from '../../../core/content/scanner-labels';
import { ScanResult, ScannerEventSummary } from '../../../data-access/models';
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import {
  ActionFeedback,
  ActionFeedbackTone,
} from '../../../shared/ui/action-feedback/action-feedback';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';
import { ScanResultPanel } from '../../../shared/ui/scan-result-panel/scan-result-panel';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';

interface FeedbackMessage {
  message: string;
  title: string;
  tone: ActionFeedbackTone;
}

@Component({
  selector: 'app-scanner-page',
  imports: [
    AdmissionProgress,
    ScanEventHeading,
    QrReader,
    ActionFeedback,
    EmptyState,
    ErrorState,
    LoadingState,
    RouterLink,
    ScanResultPanel,
    StatusBadge,
  ],
  templateUrl: './scanner-page.html',
  styleUrl: './scanner-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScannerPage {
  private readonly injector = inject(Injector);
  private readonly resultBox = viewChild<ElementRef<HTMLElement>>('resultBox');
  private readonly codeInput = viewChild<ElementRef<HTMLInputElement>>('codeInput');
  protected readonly persisted = inject(ScannerRepository).persisted;
  private generation = 0;
  private readonly auth = inject(MockAuth);
  private readonly route = inject(ActivatedRoute);
  private readonly scannerRepository = inject(ScannerRepository);
  private readonly routeParams = toSignal(this.route.paramMap);
  private readonly routeQueryParams = toSignal(this.route.queryParamMap);
  private readonly pageState = createAsyncPageState();

  protected readonly labels = scannerLabels;
  protected readonly loading = this.pageState.loading;
  protected readonly validating = signal(false);
  protected readonly checkingIn = signal(false);
  protected readonly errorMessage = this.pageState.errorMessage;
  protected readonly feedback = signal<FeedbackMessage | null>(null);
  protected readonly submitted = signal(false);
  protected readonly eventSummary = signal<ScannerEventSummary | null>(null);
  protected readonly qrCode = signal('');
  protected readonly currentResult = signal<ScanResult | null>(null);
  protected readonly previousResults = signal<ScanResult[]>([]);
  protected readonly formatDate = formatDateEsVe;
  protected readonly eventId = computed(() => this.routeParams()?.get('eventId') ?? null);
  protected readonly isValidInput = computed(() => this.qrCode().trim().length > 0);
  protected readonly canCheckIn = computed(
    () =>
      this.currentResult()?.status === 'accepted' &&
      !this.currentResult()?.checkedInAt &&
      Boolean(this.currentResult()?.ticket),
  );

  constructor() {
    effect(() => {
      // Clear a previous validation only when the event or its QR link changes.
      this.eventId();
      const qrCode = this.routeQueryParams()?.get('qr')?.trim();

      this.generation++;
      this.validating.set(false);
      this.checkingIn.set(false);
      this.previousResults.set([]);
      this.updateQrCode(qrCode ?? '');
    });
    watchScanEvent(this.eventId, (id) => {
      if (!this.checkingIn())
        this.currentResult.update((result) => this.scannerRepository.recheckPending(id, result));
      void this.loadEvent(id, this.eventSummary()?.event.id !== id || this.loading());
    });
  }

  private readonly reader = viewChild(QrReader);
  protected next(camera = false) {
    const generation = this.generation;
    const previous = this.currentResult();
    if (previous) this.previousResults.update((results) => [previous, ...results].slice(0, 5));
    this.updateQrCode('');
    afterNextRender(
      () => {
        if (generation !== this.generation) return;
        if (camera) {
          void this.reader()?.start();
        } else this.codeInput()?.nativeElement.focus();
      },
      { injector: this.injector },
    );
  }
  protected onScan(value: string) {
    if (this.validating() || this.checkingIn()) return;
    this.updateQrCode(value);
    void this.validate();
  }
  protected async validate(): Promise<void> {
    this.submitted.set(true);

    if (!this.isValidInput()) {
      this.codeInput()?.nativeElement.focus();
      return;
    }
    if (this.validating() || this.checkingIn()) {
      return;
    }

    const eventId = this.eventId();

    if (!eventId) {
      return;
    }

    const generation = this.generation;
    this.reader()?.stop();
    this.validating.set(true);
    this.feedback.set(null);

    try {
      const result = await this.scannerRepository.validateTicket(eventId, this.qrCode());

      if (generation !== this.generation) return;
      this.recordResult(result);
    } catch {
      if (generation !== this.generation) return;
      this.feedback.set({
        message: this.labels.scannerPage.operationError,
        title: this.labels.actionFeedback.operationFailed.title,
        tone: 'error',
      });
    } finally {
      if (generation === this.generation) this.validating.set(false);
    }
  }

  protected async checkIn(): Promise<void> {
    if (!this.canCheckIn() || this.checkingIn()) {
      return;
    }

    const eventId = this.eventId();
    const scannerUserId = this.auth.currentScannerUserId();

    if (!eventId || !scannerUserId) {
      return;
    }

    const generation = this.generation;
    this.checkingIn.set(true);
    this.feedback.set(null);

    try {
      const result = await this.scannerRepository.checkIn(
        eventId,
        this.currentResult()?.ticket?.qrCode ?? this.qrCode(),
        scannerUserId,
      );

      if (generation !== this.generation) return;
      this.recordResult(result);
    } catch {
      if (generation !== this.generation) return;
      this.feedback.set({
        message: this.labels.scannerPage.operationError,
        title: this.labels.actionFeedback.operationFailed.title,
        tone: 'error',
      });
    } finally {
      if (generation === this.generation) this.checkingIn.set(false);
    }
  }

  protected updateQrCode(value: string): void {
    this.feedback.set(null);
    this.currentResult.set(null);
    this.submitted.set(false);
    this.qrCode.set(value);
  }

  protected retryLoad(): void {
    const eventId = this.eventId();

    if (eventId) {
      void this.loadEvent(eventId);
    }
  }

  private recordResult(result: ScanResult): void {
    this.currentResult.set(result);

    afterNextRender(
      () => {
        const panel = this.resultBox()?.nativeElement;
        panel?.focus({ preventScroll: true });
        panel?.scrollIntoView?.({ block: 'nearest' });
      },
      { injector: this.injector },
    );
  }

  private async loadEvent(eventId: string, showLoading = true): Promise<void> {
    const requestId = this.pageState.start(showLoading);

    try {
      const eventSummary = await this.scannerRepository.getEventSummary(eventId);

      if (!this.pageState.isCurrent(requestId)) {
        return;
      }

      this.eventSummary.set(eventSummary);
    } catch {
      if (this.pageState.isCurrent(requestId)) {
        if (!showLoading) {
          this.feedback.set({
            title: 'Conteo sin actualizar',
            message:
              'El resultado de la entrada se conserva. Revisa las estadísticas para ver el total.',
            tone: 'error',
          });
          return;
        }
        this.eventSummary.set(null);
        this.pageState.setError(requestId, this.labels.scannerPage.errorDescription);
      }
    } finally {
      this.pageState.finish(requestId, showLoading);
    }
  }
}
