import { SeatGrid } from '../../../shared/ui/seat-grid/seat-grid';
import { mappedTiers, ZoneMap } from '../../../shared/ui/zone-map/zone-map';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  ElementRef,
  Injector,
  afterNextRender,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MockAuth } from '../../../core/auth/mock-auth';
import { appLabels } from '../../../core/content/app-labels';
import {
  Currency,
  Event,
  EventCategory,
  Venue,
  TicketTypeStatus,
} from '../../../data-access/models';
import {
  OrganizerRepository,
  SaveOrganizerEventInput,
} from '../../../data-access/repositories/organizer-repository';
import { eventErrors, TicketDraft, validCover, validPrice } from '../../../data-access/event-rules';
import { formatDateEsVe, formatMoneyEsVe } from '../../../shared/formatting/formatters';
import { createAsyncPageState } from '../../../shared/state/async-page-state';
import { EmptyState, LoadingState, ErrorState } from '../../../shared/ui';
import { OrganizerEventSubnav } from '../components/organizer-event-subnav/organizer-event-subnav';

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
    SeatGrid,
    ZoneMap,
    EmptyState,
    LoadingState,
    ErrorState,
    OrganizerEventSubnav,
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
  private readonly injector = inject(Injector);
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
  protected readonly previewZones = computed(() =>
    this.types().map((t, i) => ({ ...t, id: t.id ?? 'draft-' + i, name: t.name.trim() })),
  );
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
  protected readonly statuses: TicketTypeStatus[] = ['active', 'paused', 'sold_out'];
  protected readonly money = formatMoneyEsVe;
  protected readonly priceValid = validPrice;
  protected readonly countValid = Number.isSafeInteger;
  protected readonly failedImage = signal('');
  protected readonly cover = computed(() => {
    const url = this.form().coverImageUrl.trim();
    return url && validCover(url) && url !== this.failedImage() ? url : '';
  });
  protected readonly date = computed(() => {
    const start = isoTime(this.form().startsAt);
    return start ? formatDateEsVe(start) : 'Fecha por definir';
  });
  protected readonly total = computed(() =>
    this.types().reduce(
      (sum, t) => sum + (Number.isSafeInteger(t.quantityTotal) ? t.quantityTotal : 0),
      0,
    ),
  );
  protected readonly input = computed<SaveOrganizerEventInput>(() => ({
    ...this.form(),
    showZoneMap: this.showZoneMap(),
    startsAt: isoTime(this.form().startsAt),
    endsAt: this.form().endsAt ? isoTime(this.form().endsAt) : undefined,
    status: this.target(),
  }));
  protected readonly errors = computed(() =>
    eventErrors(this.input(), this.types(), this.venue()?.capacity, this.published()),
  );
  private readonly baseline = signal('');
  private readonly snapshot = computed(() =>
    JSON.stringify([this.form(), this.types(), this.currency(), this.showZoneMap()]),
  );
  protected readonly dirty = computed(
    () => !!this.baseline() && !this.saved() && this.snapshot() !== this.baseline(),
  );
  constructor() {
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
      if (this.route.snapshot.fragment === 'zones') this.focus('#zones');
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
  protected setStatus(index: number, value: string) {
    const status = this.statuses.find((s) => s === value);
    if (status) this.tier(index, { status });
  }
  protected moveZone(index: number, step: number) {
    const next = index + step;
    const tiers = [...this.types()];
    if (!tiers[index] || !tiers[next]) return;
    [tiers[index], tiers[next]] = [tiers[next], tiers[index]];
    this.types.set(tiers);
    this.failure.set('');
    this.focus('#zone-position-' + next);
  }
  protected addTier() {
    this.types.update((types) => [
      ...types,
      { ...newTier(this.currency()), name: types.length ? '' : 'General' },
    ]);
    this.focus('#tier-' + (this.types().length - 1));
  }
  protected removeTier(index: number) {
    if (!this.types()[index]?.id) this.types.update((types) => types.filter((_, i) => i !== index));
  }
  protected readonly sections = [
    { id: 'basics', label: 'Datos' },
    { id: 'schedule', label: 'Horario' },
    { id: 'inventory', label: 'Entradas' },
    { id: 'preview', label: 'Vista previa' },
  ];
  protected jump(id: string) {
    const target = this.host.nativeElement.querySelector<HTMLElement>('#' + id);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: 'start' });
  }
  private focus(selector: string) {
    afterNextRender(
      () => {
        const el = this.host.nativeElement.querySelector<HTMLElement>(selector);
        el?.focus({ preventScroll: true });
        el?.scrollIntoView?.({ block: 'center' });
      },
      { injector: this.injector },
    );
  }
  protected review(dialog: HTMLDialogElement) {
    if (this.validate('published')) dialog.showModal();
  }
  private validate(status: 'draft' | 'published') {
    this.submitted.set(true);
    this.failure.set('');
    this.target.set(status);
    if (Object.values(this.errors()).some(Boolean)) {
      this.focus('[aria-invalid="true"], #inventory-error');
      return false;
    }
    return true;
  }
  protected async save(status: 'draft' | 'published') {
    const org = this.auth.currentOrganizerId();
    if (!org || this.saving() || this.saved() || !this.validate(status)) return;
    this.saving.set(true);
    try {
      const result = await this.repo.saveEvent(org, this.eventId(), this.input(), this.types());
      this.persisted.set(this.repo.lastSavePersisted());
      this.saved.set(result);
      this.focus('#result');
    } catch (error) {
      this.failure.set(
        error instanceof Error ? error.message : 'No se pudo guardar. Vuelve a intentarlo.',
      );
      this.focus('#save-error');
    } finally {
      this.saving.set(false);
    }
  }
}
