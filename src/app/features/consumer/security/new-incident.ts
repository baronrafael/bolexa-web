import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BackLink } from '../back-link';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Security } from '../../../data-access/repositories/security';
import { appLabels } from '../../../core/content/app-labels';
import { IncidentSubject } from '../../../data-access/models';
import {
  caseLabels,
  exposureLabels,
  reportedDomain,
  sources,
  noteError,
} from '../../../data-access/incident-rules';

type Report = Extract<IncidentSubject, { kind: 'site' }>;
type Kind = Exclude<IncidentSubject['kind'], 'site'>;

@Component({
  selector: 'app-new-incident',
  imports: [BackLink, RouterLink],
  templateUrl: './new-incident.html',
  styleUrl: './new-incident.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewIncident {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  protected readonly service = inject(Security);
  protected readonly site = !!this.route.snapshot.data['site'];
  protected readonly labels = caseLabels;
  protected readonly kinds: Kind[] = ['ticket', 'payment', 'resale', 'account'];
  protected readonly sources = sources;
  protected readonly channels = Object.keys(sources) as Report['source'][];
  protected readonly exposureLabels = exposureLabels;
  protected readonly exposures = Object.keys(exposureLabels) as Report['exposure'][];
  protected readonly official = appLabels.brand.demoDomain;
  protected readonly address = signal('');
  protected readonly addressTouched = signal(false);
  protected readonly invalidAddress = computed(
    () => !this.domain() && (this.attempted() || (this.addressTouched() && !!this.address())),
  );
  protected readonly domain = computed(() => reportedDomain(this.address()));
  protected readonly description = signal('');
  protected readonly kind = signal<Kind>('ticket');
  protected readonly source = signal<Report['source'] | ''>('');
  protected readonly exposure = signal<Report['exposure'] | ''>('');
  protected readonly reference = signal('');
  protected readonly error = signal('');
  protected readonly attempted = signal(false);
  protected readonly busy = signal(false);
  protected readonly textError = computed(() => noteError(this.description()));
  protected readonly duplicate = computed(() => this.service.reportFor(this.domain()));
  constructor() {
    if (this.site) return;
    const params = this.route.snapshot.queryParamMap;
    if (params.has('order')) {
      this.kind.set('payment');
      const order = this.service.orders().find((o) => o.id === params.get('order'));
      if (order) this.reference.set(order.id);
    } else {
      if (params.get('kind') === 'resale') this.kind.set('resale');
      const ticket = this.service.history().find((t) => t.id === params.get('ticket'));
      if (ticket) this.reference.set(ticket.id);
    }
  }
  protected changeKind(value: string) {
    this.kind.set(value as Kind);
    this.reference.set('');
    this.error.set('');
  }
  protected setSource(value: string) {
    this.source.set(this.channels.find((key) => key === value) ?? '');
  }
  protected async submit(form: HTMLFormElement) {
    if (this.busy()) return;
    this.attempted.set(true);
    this.error.set('');
    const source = this.source(),
      exposure = this.exposure(),
      kind = this.kind(),
      id = this.reference() || undefined;
    let subject: IncidentSubject;
    const focus = (selector: string) => form.querySelector<HTMLElement>(selector)?.focus();
    if (this.site) {
      const domain = this.domain();
      if (!domain || this.duplicate()) return focus('#address');
      if (!source) return focus('#source');
      if (!exposure) return focus('[name="exposure"]');
      subject = { kind: 'site', domain, source, exposure };
    } else {
      if (this.textError()) return focus('#description');
      subject = {
        kind,
        description: this.description(),
        ticketId: kind === 'ticket' || kind === 'resale' ? id : undefined,
        orderId: kind === 'payment' ? id : undefined,
      };
    }
    this.busy.set(true);
    try {
      const caseId = await this.service.open(subject);
      await this.router.navigate(['/security/incidents', caseId], { replaceUrl: true });
    } catch (error) {
      this.error.set(
        error instanceof Error ? error.message : 'No se pudo guardar el caso. Inténtalo de nuevo.',
      );
    } finally {
      this.busy.set(false);
    }
  }
}
