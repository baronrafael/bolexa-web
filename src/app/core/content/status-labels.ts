import type {
  AdmissionStatus,
  EventStatus,
  OrderStatus,
  OrganizerStatus,
  ScanResultStatus,
  TicketTypeStatus,
} from '../../data-access/models';

export const statusLabels = {
  fallback: 'Estado',
  event: {
    draft: 'Borrador',
    published: 'Publicado',
    cancelled: 'Cancelado',
    completed: 'Completado',
  } satisfies Record<EventStatus, string>,
  organizer: {
    pending: 'Pendiente',
    active: 'Activo',
    suspended: 'Suspendido',
  } satisfies Record<OrganizerStatus, string>,
  ticketType: {
    active: 'Activo',
    paused: 'Pausado',
    sold_out: 'Agotado',
  } satisfies Record<TicketTypeStatus, string>,
  order: {
    pending: 'Pendiente',
    paid: 'Pagado',
    cancelled: 'Cancelado',
    expired: 'Expirado',
    refunded: 'Reembolsado',
    manual_review: 'En revisión',
    failed: 'Fallido',
  } satisfies Record<OrderStatus, string>,
  ticket: {
    listed: 'En reventa',
    valid: 'Válido',
    used: 'Usado',
    cancelled: 'Cancelado',
    refunded: 'Reembolsado',
  } satisfies Record<AdmissionStatus, string>,
  scan: {
    accepted: 'Válido',
    already_used: 'Ya usado',
    invalid_ticket: 'Inválido',
    wrong_event: 'Evento incorrecto',
    cancelled: 'Cancelado',
    refunded: 'Reembolsado',
  } satisfies Record<ScanResultStatus, string>,
} as const;
