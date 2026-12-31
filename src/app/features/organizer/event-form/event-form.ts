import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';
import { mappedTiers } from '../../../shared/ui/zone-map/zone-map';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { EventPreview } from './event-preview/event-preview';
import { TicketTierEditor } from './ticket-tier-editor/ticket-tier-editor';
import { TierPrices } from './tier-prices/tier-prices';
import { ZoneEditor } from './zone-editor/zone-editor';
import {
  afterRenderEffect,
  viewChildren,
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  ElementRef,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import { Currency, Event, EventCategory, TicketType, Venue } from '../../../data-access/models';
import {
  OrganizerRepository,
  SaveOrganizerEventInput,
} from '../../../data-access/repositories/organizer-repository';
import {
  eventErrors,
  ticketFieldErrors,
  TicketDraft,
  validCover,
} from '../../../data-access/event-rules';
import { formatDateEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, ErrorState, LoadingState } from '../../../shared/ui/page-states';

function localTime(iso: string) {
  const millis = Date.parse(iso);
  return Number.isFinite(millis) ? new Date(millis - 4 * 3600000).toISOString().slice(0, 16) : '';
}
function isoTime(local: string) {
  const time = Date.parse(local + '-04:00');
  return Number.isFinite(time) ? new Date(time).toISOString() : '';
}
function newTier(currency: Currency): TicketDraft {
  return {
    name: 'General',
    price: 0,
    currency,
    quantityTotal: 100,
    quantitySold: 0,
    status: 'active',
  };
}
function values(event?: Event) {
  return {
    title: event?.title ?? '',
    category: event?.category ?? 'concert',
    description: event?.description ?? '',
    venueId: event?.venueId ?? '',
    startsAt: localTime(event?.startsAt ?? new Date(Date.now() + 86400000).toISOString()),
    endsAt: localTime(event?.endsAt ?? ''),
    coverImageUrl: event?.coverImageUrl ?? '',
  };
}
@Component({
  selector: 'app-event-form',
  imports: [
    StatusBadge,
    EventPreview,
    TicketTierEditor,
    TierPrices,
    ZoneEditor,
    EmptyState,
    LoadingState,
    ErrorState,
    RouterLink,
  ],
  templateUrl: './event-form.html',
  styleUrl: './event-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'beforeUnload($event)' },
})
export class EventForm {
  private readonly auth = inject(MockAuth);
  private readonly repo = inject(OrganizerRepository);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap);
  private readonly page = createAsyncPageState();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly focusAfterRender = injectFocusAfterRender();
  protected readonly eventId = computed(() => this.params()?.get('eventId') ?? null);
  protected readonly loading = this.page.loading;
  protected readonly error = this.page.errorMessage;
  protected readonly missing = this.page.notFound;
  protected readonly current = signal<Event | undefined>(undefined);
  protected readonly published = computed(() => this.current()?.status === 'published');
  protected readonly persisted = signal(true);
  protected readonly saved = signal<Event | null>(null);
  protected readonly saving = signal(false);
  protected readonly failure = signal('');
  protected readonly submitted = signal(false);
  protected readonly target = signal<'draft' | 'published'>('draft');
  protected readonly form = signal(values());
  protected readonly types = signal<TicketDraft[]>([]);
  protected readonly showZoneMap = signal(false);
  protected readonly currency = signal<Currency>('USD');
  protected readonly locked = computed(() => this.types().some((t) => !!t.id));
  protected readonly venues = signal<Venue[]>([]);
  protected readonly venue = computed(() =>
    this.venues().find((v) => v.id === this.form().venueId),
  );
  protected readonly labels = appLabels;
  protected readonly categories = Object.keys(
    appLabels.shared.eventCard.categories,
  ) as EventCategory[];
  protected readonly failedImage = signal('');
  protected readonly cover = computed(() => {
    const url = this.form().coverImageUrl.trim();
    return url && validCover(url) && url !== this.failedImage() ? url : '';
  });
  protected readonly capacityUsed = computed(() =>
    this.types().reduce(
      (sum, type) =>
        sum +
        (Number.isSafeInteger(type.quantityTotal) && type.quantityTotal > 0
          ? type.quantityTotal
          : 0),
      0,
    ),
  );
  protected readonly excess = computed(() =>
    Math.max(0, this.capacityUsed() - (this.venue()?.capacity ?? Infinity)),
  );
  protected readonly date = computed(() => {
    const start = isoTime(this.form().startsAt);
    return start ? formatDateEsVe(start) : 'Fecha por definir';
  });
  protected readonly input = computed<SaveOrganizerEventInput>(() => ({
    ...this.form(),
    showZoneMap: this.showZoneMap(),
    startsAt: isoTime(this.form().startsAt),
    endsAt: this.form().endsAt ? isoTime(this.form().endsAt) : undefined,
    status: this.target(),
  }));
  protected readonly tierErrors = computed(() => ticketFieldErrors(this.types()));
  protected readonly hasTierErrors = computed(() =>
    this.tierErrors().some((errors) => Object.keys(errors).length > 0),
  );
  protected readonly errors = computed(() =>
    eventErrors(
      this.input(),
      this.types(),
      this.venue()?.capacity,
      this.published(),
      this.tierErrors(),
    ),
  );
  protected readonly hasErrors = computed(() => Object.values(this.errors()).some(Boolean));
  private originalTypes?: TicketType[];
  private readonly baseline = signal('');
  private readonly snapshot = computed(() =>
    JSON.stringify([this.form(), this.types(), this.currency(), this.showZoneMap()]),
  );
  protected readonly dirty = computed(
    () => !!this.baseline() && !this.saved() && this.snapshot() !== this.baseline(),
  );
  protected readonly activeSection = signal('basics');
  private readonly chapters = viewChildren<ElementRef<HTMLElement>>('chapter');
  constructor() {
    afterRenderEffect((onCleanup) => {
      const elements = this.chapters().map((c) => c.nativeElement);
      if (!elements.length || typeof IntersectionObserver === 'undefined') return;
      const observer = new IntersectionObserver(
        () => {
          const blocks = elements.map((el) => el.getBoundingClientRect());
          const marker = Math.max(innerHeight * 0.32, 85);
          const active = blocks.reduce(
            (current, block, i) => (block.top <= marker ? i : current),
            0,
          );
          const last = blocks[blocks.length - 1];
          const index = last.top > 0 && last.bottom <= innerHeight + 1 ? blocks.length - 1 : active;
          this.activeSection.set(this.sections[index].id);
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] },
      );
      for (const chapter of elements) observer.observe(chapter);
      onCleanup(() => observer.disconnect());
    });
    effect(() => {
      const org = this.auth.currentOrganizerId(),
        id = this.eventId();
      if (org) untracked(() => void this.load(org, id));
    });
  }
  canLeave() {
    if (this.saving()) return false;
    return !this.dirty() || window.confirm('Tienes cambios sin guardar. ¿Salir y descartarlos?');
  }
  protected beforeUnload(e: BeforeUnloadEvent) {
    if (this.dirty() || this.saving()) e.preventDefault();
  }
  protected retry() {
    const id = this.auth.currentOrganizerId();
    if (id) void this.load(id, this.eventId());
  }
  private async load(org: string, id: string | null) {
    const request = this.page.start();
    this.baseline.set('');
    this.failure.set('');
    this.submitted.set(false);
    this.saved.set(null);
    this.activeSection.set('basics');
    this.failedImage.set('');
    try {
      const [venues, detail] = await Promise.all([
        this.repo.listVenues(),
        id ? this.repo.getEvent(org, id) : null,
      ]);
      if (!this.page.isCurrent(request)) return;
      if (id && !detail) {
        this.page.setNotFound(request);
        return;
      }
      this.venues.set(venues);
      this.current.set(detail?.event);
      this.originalTypes = detail?.ticketTypes;
      this.form.set(values(detail?.event));
      const zones = mappedTiers(detail);
      this.showZoneMap.set(zones.length > 0);
      this.types.set(
        detail
          ? (zones.length ? zones : detail.ticketTypes).map((t) => ({ ...t }))
          : [newTier('USD')],
      );
      this.currency.set(detail?.ticketTypes[0]?.currency ?? 'USD');
      this.baseline.set(this.snapshot());
      if (this.route.snapshot.fragment === 'zones') this.focusAfterRender('#zones');
    } catch {
      this.page.setError(request, 'No pudimos cargar los datos del evento.');
    } finally {
      this.page.finish(request);
    }
  }
  protected patch(change: Partial<ReturnType<typeof values>>) {
    this.failure.set('');
    if (
      change.venueId !== undefined &&
      change.venueId !== this.form().venueId &&
      this.form().venueId
    )
      this.showZoneMap.set(false);
    this.form.update((v) => ({ ...v, ...change }));
  }
  protected setCategory(value: string) {
    const category = this.categories.find((c) => c === value);
    if (category) this.patch({ category });
  }
  protected setCurrency(value: string) {
    if (this.locked() || (value !== 'USD' && value !== 'VES')) return;
    this.currency.set(value);
    this.types.update((types) => types.map((t) => ({ ...t, currency: value })));
  }
  protected tier(index: number, change: Partial<TicketDraft>) {
    this.failure.set('');
    this.types.update((types) => types.map((t, i) => (i === index ? { ...t, ...change } : t)));
  }
  protected setZoneMap(enabled: boolean) {
    this.showZoneMap.set(enabled);
    this.failure.set('');
  }
  protected moveZone(index: number, step: number) {
    const next = index + step;
    const tiers = [...this.types()];
    if (!tiers[index] || !tiers[next]) return;
    [tiers[index], tiers[next]] = [tiers[next], tiers[index]];
    this.types.set(tiers);
    this.failure.set('');
    this.focusAfterRender('#zone-position-' + next);
  }
  protected addTier() {
    this.failure.set('');
    this.types.update((types) => [
      ...types,
      { ...newTier(this.currency()), name: types.length ? '' : 'General' },
    ]);
    this.focusAfterRender('#tier-' + (this.types().length - 1));
  }
  protected removeTier(index: number) {
    if (this.types()[index]?.id) return;
    this.failure.set('');
    this.types.update((types) => types.filter((_, i) => i !== index));
    this.focusAfterRender(
      this.types().length ? '#tier-' + Math.min(index, this.types().length - 1) : '#add-tier',
    );
  }
  protected readonly sections = [
    { id: 'basics', label: 'Datos' },
    { id: 'schedule', label: 'Horario' },
    { id: 'inventory', label: 'Entradas' },
    { id: 'preview', label: 'Vista previa' },
  ];
  protected jump(id: string) {
    this.activeSection.set(id);
    const target = this.host.nativeElement.querySelector<HTMLElement>('#' + id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: 'start' });
  }
  protected review(dialog: HTMLDialogElement) {
    if (this.validate('published')) dialog.showModal();
  }
  private validate(status: 'draft' | 'published') {
    this.submitted.set(true);
    this.failure.set('');
    this.target.set(status);
    if (this.hasErrors()) {
      this.focusAfterRender('[aria-invalid="true"], #inventory-error');
      return false;
    }
    return true;
  }
  protected async save(status: 'draft' | 'published') {
    const org = this.auth.currentOrganizerId();
    if (!org || this.saving() || this.saved() || !this.validate(status)) return;
    this.saving.set(true);
    try {
      const result = await this.repo.saveEvent(
        org,
        this.eventId(),
        this.input(),
        this.types(),
        this.originalTypes,
      );
      this.persisted.set(this.repo.lastSavePersisted());
      this.saved.set(result);
      this.focusAfterRender('#result');
    } catch (error) {
      this.failure.set(
        error instanceof Error ? error.message : 'No se pudo guardar. Vuelve a intentarlo.',
      );
      this.focusAfterRender('#save-error');
    } finally {
      this.saving.set(false);
    }
  }
}
