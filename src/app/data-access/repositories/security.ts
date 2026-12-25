import { computed, inject, Injectable } from '@angular/core';
import { MockAuth } from '../../core/auth/mock-auth';
import { MockDatabase } from '../mock/mock-database';
import { IncidentStep, IncidentSubject, MockDatabaseState, Ticket } from '../models';
import {
  caseLabels,
  exposureLabels,
  noteError,
  outcomes,
  reportedDomain,
  sources,
} from '../incident-rules';
import { canViewHistory, ownershipHistory } from '../ownership';
import { renewCode, ticketState } from '../ticket-state';

function activeReport(state: MockDatabaseState, userId: string | null, domain: string) {
  return state.incidents?.find(
    (issue) =>
      issue.userId === userId &&
      issue.status !== 'resolved' &&
      issue.subject.kind === 'site' &&
      issue.subject.domain === domain,
  );
}

function canRenew(state: MockDatabaseState, ticket: Ticket, userId: string) {
  return (
    ticket.userId === userId &&
    !ticket.invitation &&
    !ticket.checkedInAt &&
    ticketState(
      ticket,
      state.events.find((e) => e.id === ticket.eventId),
      Date.now(),
    ) === 'valid' &&
    state.orders.some(
      (o) => o.id === ticket.orderId && o.eventId === ticket.eventId && o.status === 'paid',
    )
  );
}

function validateSubject(
  state: MockDatabaseState,
  owner: string,
  input: IncidentSubject,
): IncidentSubject {
  if (input.kind === 'site') {
    const domain = reportedDomain(input.domain);
    if (
      !domain ||
      !Object.hasOwn(sources, input.source) ||
      !Object.hasOwn(exposureLabels, input.exposure)
    )
      throw new Error('Comprueba el dominio y los datos de la denuncia.');
    return { kind: 'site', domain, source: input.source, exposure: input.exposure };
  }
  const { kind, ticketId, orderId } = input;
  const error = noteError(input.description);
  if (error) throw new Error(error);
  if (!Object.hasOwn(caseLabels, kind) || (ticketId && orderId))
    throw new Error('Revisa el tipo de incidencia.');
  if (ticketId) {
    const ticket = state.tickets.find((t) => t.id === ticketId);
    if (
      !ticket ||
      !canViewHistory(state, ticket, owner) ||
      (kind !== 'ticket' && kind !== 'resale')
    )
      throw new Error('Esta entrada no está asociada a tu cuenta.');
  }
  if (
    orderId &&
    (kind !== 'payment' || !state.orders.some((o) => o.id === orderId && o.userId === owner))
  )
    throw new Error('Esta compra no pertenece a tu cuenta.');
  return { kind, ticketId, orderId, description: input.description.trim() };
}

@Injectable({ providedIn: 'root' })
export class Security {
  private readonly db = inject(MockDatabase);
  private readonly auth = inject(MockAuth);
  private readonly userId = computed(() =>
    this.auth.hasRole('consumer') ? this.auth.currentUser().id : null,
  );
  readonly persisted = this.db.lastSavePersisted;
  readonly cases = computed(() =>
    (this.db.state().incidents ?? [])
      .filter((i) => i.userId === this.userId())
      .sort((a, b) => Date.parse(b.steps.at(-1)!.at) - Date.parse(a.steps.at(-1)!.at)),
  );
  readonly history = computed(() => {
    const user = this.userId();
    return user ? ownershipHistory(this.db.state(), user) : [];
  });
  readonly orders = computed(() => {
    const state = this.db.state();
    return state.orders
      .filter((o) => o.userId === this.userId())
      .map((order) => ({
        id: order.id,
        eventId: order.eventId,
        title: state.events.find((e) => e.id === order.eventId)?.title ?? 'Compra',
      }));
  });

  renewable(id: string) {
    const state = this.db.state();
    const ticket = state.tickets.find((t) => t.id === id);
    const user = this.userId();
    return !!(user && ticket && canRenew(state, ticket, user));
  }

  reportFor(domain: string) {
    return activeReport(this.db.state(), this.userId(), domain);
  }

  open(input: IncidentSubject) {
    return this.commit((state, userId) => {
      const subject = validateSubject(state, userId, input);
      const cases = (state.incidents ??= []);
      if (subject.kind === 'site' && activeReport(state, userId, subject.domain))
        throw new Error(
          'Ya tienes una denuncia abierta para ese dominio. Añade información desde Mis incidencias.',
        );
      const id = crypto.randomUUID();
      cases.push({
        id,
        userId,
        subject,
        status: 'open',
        steps: [{ kind: 'opened', at: new Date().toISOString() }],
      });
      return id;
    });
  }

  update(id: string, revision: number, step: Exclude<IncidentStep, { kind: 'opened' }>) {
    return this.commit((state, userId) => {
      const issue = state.incidents?.find((i) => i.id === id && i.userId === userId);
      if (!issue || issue.steps.length !== revision)
        throw new Error('El caso cambió o ya no está disponible. Revisa su estado.');
      const invalid = 'Esta acción ya no está disponible para el caso.';
      if ((issue.status === 'resolved') !== (step.kind === 'reopened')) throw new Error(invalid);
      switch (step.kind) {
        case 'review':
          if (issue.status !== 'open') throw new Error(invalid);
          issue.status = 'review';
          break;
        case 'reopened': {
          const { subject } = issue;
          if (subject.kind === 'site' && activeReport(state, userId, subject.domain))
            throw new Error('Ya tienes una denuncia abierta para este dominio.');
          issue.status = 'open';
          break;
        }
        case 'resolved':
          if (issue.status !== 'review' || !Object.hasOwn(outcomes, step.outcome))
            throw new Error(invalid);
          issue.status = 'resolved';
          break;
        case 'note': {
          const error = noteError(step.text);
          if (error) throw new Error(error);
          step = { kind: 'note', text: step.text.trim() };
          break;
        }
        case 'renewed': {
          const { subject } = issue;
          const ticket =
            subject.kind === 'ticket' && state.tickets.find((t) => t.id === subject.ticketId);
          if (issue.status !== 'review' || !ticket || !canRenew(state, ticket, userId))
            throw new Error(
              'No puedes renovar este QR. Revisa la titularidad, la vigencia y las invitaciones.',
            );
          renewCode(ticket);
          ticket.updatedAt = new Date().toISOString();
          break;
        }
        default:
          throw new Error(invalid);
      }
      issue.steps.push({ ...step, at: new Date().toISOString() });
      return id;
    });
  }

  private commit(change: (state: MockDatabaseState, userId: string) => string) {
    const userId = this.userId();
    return this.db.transaction(() => {
      if (!userId || userId !== this.userId()) throw new Error('Necesitas un perfil de comprador.');
      let id = '';
      this.db.update((state) => {
        id = change(state, userId);
      });
      return id;
    });
  }
}
