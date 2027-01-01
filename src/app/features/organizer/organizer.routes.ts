import type { Routes } from '@angular/router';
import type { TicketTypes } from './ticket-types/ticket-types';
import type { EventForm } from './event-form/event-form';

export const organizerRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'notifications',
    title: 'Notificaciones del organizador | Bolexa',
    loadComponent: () =>
      import('./organizer-notices/organizer-notices').then((m) => m.OrganizerNotices),
  },
  {
    path: 'dashboard',
    title: 'Panel del organizador | Bolexa',
    loadComponent: () => import('./dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'events',
    title: 'Mis eventos | Bolexa',
    loadComponent: () => import('./events/events').then((m) => m.Events),
  },
  {
    path: 'events/new',
    canDeactivate: [(form: EventForm) => form.canLeave()],
    title: 'Crear evento | Bolexa',
    loadComponent: () => import('./event-form/event-form').then((m) => m.EventForm),
  },
  {
    path: 'events/:eventId',
    title: 'Gestión del evento | Bolexa',
    loadComponent: () => import('./event-detail/event-detail').then((m) => m.OrganizerEventDetail),
  },
  {
    path: 'events/:eventId/edit',
    canDeactivate: [(form: EventForm) => form.canLeave()],
    title: 'Editar evento | Bolexa',
    loadComponent: () => import('./event-form/event-form').then((m) => m.EventForm),
  },
  {
    path: 'events/:eventId/ticket-types',
    canDeactivate: [(inventory: TicketTypes) => inventory.canLeave()],
    title: 'Tipos de entrada | Bolexa',
    loadComponent: () => import('./ticket-types/ticket-types').then((m) => m.TicketTypes),
  },
  {
    path: 'events/:eventId/orders',
    title: 'Órdenes | Bolexa',
    loadComponent: () => import('./orders/orders').then((m) => m.Orders),
  },
  {
    path: 'events/:eventId/attendees',
    title: 'Asistentes | Bolexa',
    loadComponent: () => import('./attendees/attendees').then((m) => m.Attendees),
  },
  {
    path: 'events/:eventId/reports',
    title: 'Reportes | Bolexa',
    loadComponent: () => import('./reports/reports').then((m) => m.Reports),
  },
];
