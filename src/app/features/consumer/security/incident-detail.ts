import { EmptyState } from '../../../shared/ui/page-states';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BackLink } from '../back-link';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { Security } from '../../../data-access/repositories/security';
import { appLabels } from '../../../core/content/app-labels';
import {
  caseLabels,
  caseStates,
  sources,
  exposureLabels,
  outcomes,
} from '../../../data-access/incident-rules';
import type { Incident, IncidentStep } from '../../../data-access/models';
import { StatusBadge } from '../../../shared/ui/status-badge/status-badge';
import { ActivityTimeline } from './activity-timeline';
import { injectFocusAfterRender } from '../../../shared/ui/focus-after-render';

const stepLabels = {
  opened: 'Caso registrado en la demo',
  review: 'Iniciaste la revisión',
  renewed: 'QR renovado',
  reopened: 'Reabriste la incidencia',
  resolved: 'Marcaste el caso como resuelto',
  note: 'Añadiste información',
} satisfies Record<IncidentStep['kind'], string>;

@Component({
  selector: 'app-incident-detail',
  imports: [EmptyState, BackLink, RouterLink, ActivityTimeline, StatusBadge],
  templateUrl: './incident-detail.html',
  styleUrl: './incident-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IncidentDetail {
  protected readonly service = inject(Security);
  private readonly params = toSignal(inject(ActivatedRoute).paramMap, { requireSync: true });
  private readonly focus = injectFocusAfterRender();
  protected readonly issue = computed(() =>
    this.service.cases().find((i) => i.id === this.params().get('id')),
  );
  protected readonly renewed = computed(() => {
    const steps = this.issue()?.steps;
    return (
      steps?.filter((step) => step.kind === 'review' || step.kind === 'renewed').at(-1)?.kind ===
      'renewed'
    );
  });
  protected readonly timeline = computed(
    () =>
      this.issue()?.steps.map((step) => ({
        at: step.at,
        label: stepLabels[step.kind],
        detail:
          step.kind === 'note'
            ? step.text
            : step.kind === 'resolved'
              ? outcomes[step.outcome]
              : undefined,
      })) ?? [],
  );
  protected readonly ticket = computed(() => {
    const subject = this.issue()?.subject;
    if (subject?.kind !== 'ticket' && subject?.kind !== 'resale') return;
    return this.service.history().find((t) => t.id === subject.ticketId);
  });
  protected readonly order = computed(() => {
    const subject = this.issue()?.subject;
    if (subject?.kind !== 'payment') return;
    return this.service.orders().find((o) => o.id === subject.orderId);
  });
  protected readonly labels = caseLabels;
  protected readonly states = caseStates;
  protected readonly domain = appLabels.brand.demoDomain;
  protected readonly sources = sources;
  protected readonly exposures = exposureLabels;
  protected readonly outcomes = outcomes;
  protected readonly resolutions = Object.keys(outcomes) as (keyof typeof outcomes)[];
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly feedback = signal('');
  protected readonly note = signal('');
  protected readonly resolutionError = signal(false);
  protected resolve(issue: Incident, value: string) {
    const outcome = this.resolutions.find((o) => o === value);
    if (!outcome) {
      this.resolutionError.set(true);
      this.focus('#resolution');
      return;
    }
    void this.change(issue, { kind: 'resolved', outcome });
  }
  protected async change(
    issue: Incident,
    step: Exclude<IncidentStep, { kind: 'opened' }>,
    panel?: HTMLDetailsElement,
  ) {
    if (this.busy()) return;
    this.resolutionError.set(false);
    this.busy.set(true);
    this.error.set('');
    this.feedback.set('');
    try {
      await this.service.update(issue.id, issue.steps.length, step);
      if (panel) panel.open = false;
      if (step.kind === 'note' || step.kind === 'resolved') this.note.set('');
      this.feedback.set(
        step.kind === 'renewed'
          ? 'Tu QR anterior dejó de funcionar. El nuevo ya está en Mis entradas.'
          : stepLabels[step.kind] + '.',
      );
      this.focus('#feedback');
    } catch (e) {
      this.error.set(
        e instanceof Error ? e.message : 'No pudimos actualizar el caso. Inténtalo de nuevo.',
      );
      this.focus('#case-error');
    } finally {
      this.busy.set(false);
    }
  }
}
