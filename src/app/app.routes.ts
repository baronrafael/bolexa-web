import type { TicketTypes } from './features/organizer/ticket-types/ticket-types';
import type { EventForm } from './features/organizer/event-form/event-form';
import { securityRoutes } from './features/consumer/security/routes';
import { profileRoutes } from './features/consumer/profile/profile.routes';
import { inject } from '@angular/core';
import { MockDatabase } from './data-access/mock/mock-database';
import { CanMatchFn, Routes } from '@angular/router';
import { demoRoleGuard, navigationRole } from './core/auth/demo-role-guard';
import { purchasePages } from './core/navigation/purchase-pages';

// A queued sale keeps the public URL, filters and basket. Confirmations never queue.
const queuedSale: CanMatchFn = (_, [section, key]) =>
  navigationRole() === 'consumer' &&
  inject(MockDatabase)
    .state()
    .events.some(
      (e) => e.requiresQueue && (section.path === 'events' ? e.slug : e.id) === key.path,
    );

const queue = {
  canMatch: [queuedSale],
  data: { purchaseBar: true },
  pathMatch: 'full' as const,
  loadComponent: purchasePages.queue,
};

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./core/layout/public-shell/public-shell').then((m) => m.PublicShell),
    children: [
      {
        path: '',
        loadComponent: () => import('./features/consumer/home/home').then((m) => m.Home),
      },
      {
        path: 'events',
        loadComponent: () =>
          import('./features/consumer/events-list/events-list').then((m) => m.EventsList),
      },
      { path: 'events/:eventSlug', ...queue },
      { path: 'checkout/:eventId', title: 'Completa tu compra | Bolexa', ...queue },
      {
        path: 'events/:eventSlug',
        loadComponent: purchasePages.event,
        data: { purchaseBar: true },
      },
      {
        path: 'checkout/:eventId',
        title: 'Completa tu compra | Bolexa',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer', purchaseBar: true },
        loadComponent: purchasePages.checkout,
      },
      {
        path: 'checkout/:eventId/confirmation/:orderId',
        title: 'Confirmación | Bolexa',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer' },
        loadComponent: () =>
          import('./features/consumer/confirmation/confirmation').then((m) => m.Confirmation),
      },
      {
        path: 'security',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer' },
        children: securityRoutes,
      },
      {
        path: 'notifications',
        title: 'Notificaciones | Bolexa',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer' },
        loadComponent: () =>
          import('./features/consumer/notifications').then((m) => m.NotificationCenter),
      },
      {
        path: 'favorites',
        title: 'Favoritos | Bolexa',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer' },
        loadComponent: () =>
          import('./features/consumer/favorites/favorites').then((m) => m.Favorites),
      },
      {
        path: 'resale',
        title: 'Reventa de entradas | Bolexa',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer' },
        loadComponent: () => import('./features/consumer/resale/resale').then((m) => m.Resale),
      },
      {
        path: 'my-tickets',
        title: 'Mis entradas | Bolexa',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer' },
        loadComponent: () =>
          import('./features/consumer/my-tickets/my-tickets').then((m) => m.MyTickets),
      },
      {
        path: 'my-tickets/:ticketId',
        title: 'Entrada QR | Bolexa',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer' },
        loadComponent: () =>
          import('./features/consumer/ticket-detail/ticket-detail').then((m) => m.TicketDetail),
      },
      ...profileRoutes,
      {
        path: 'sell',
        title: 'Vende tu evento | Bolexa',
        loadComponent: () => import('./features/consumer/sell/sell').then((m) => m.Sell),
      },
      {
        path: 'access-denied',
        title: 'Acceso denegado | Bolexa',
        loadComponent: () =>
          import('./shared/ui/access-denied/access-denied').then((m) => m.AccessDenied),
      },
    ],
  },
  {
    path: 'organizer',
    canMatch: [demoRoleGuard],
    data: { requiredRole: 'organizer' },
    loadComponent: () =>
      import('./core/layout/organizer-shell/organizer-shell').then((m) => m.OrganizerShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Panel del organizador | Bolexa',
        loadComponent: () =>
          import('./features/organizer/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'events',
        title: 'Mis eventos | Bolexa',
        loadComponent: () => import('./features/organizer/events/events').then((m) => m.Events),
      },
      {
        path: 'events/new',
        canDeactivate: [(form: EventForm) => form.canLeave()],
        title: 'Crear evento | Bolexa',
        loadComponent: () =>
          import('./features/organizer/event-form/event-form').then((m) => m.EventForm),
      },
      {
        path: 'events/:eventId',
        title: 'Gestión del evento | Bolexa',
        loadComponent: () =>
          import('./features/organizer/event-detail/event-detail').then(
            (m) => m.OrganizerEventDetail,
          ),
      },
      {
        path: 'events/:eventId/edit',
        canDeactivate: [(form: EventForm) => form.canLeave()],
        title: 'Editar evento | Bolexa',
        loadComponent: () =>
          import('./features/organizer/event-form/event-form').then((m) => m.EventForm),
      },
      {
        path: 'events/:eventId/ticket-types',
        canDeactivate: [(inventory: TicketTypes) => inventory.canLeave()],
        title: 'Tipos de entrada | Bolexa',
        loadComponent: () =>
          import('./features/organizer/ticket-types/ticket-types').then((m) => m.TicketTypes),
      },
      {
        path: 'events/:eventId/orders',
        title: 'Órdenes | Bolexa',
        loadComponent: () => import('./features/organizer/orders/orders').then((m) => m.Orders),
      },
      {
        path: 'events/:eventId/attendees',
        title: 'Asistentes | Bolexa',
        loadComponent: () =>
          import('./features/organizer/attendees/attendees').then((m) => m.Attendees),
      },
      {
        path: 'events/:eventId/reports',
        title: 'Reportes | Bolexa',
        loadComponent: () => import('./features/organizer/reports/reports').then((m) => m.Reports),
      },
    ],
  },
  {
    path: 'scan',
    canMatch: [demoRoleGuard],
    data: { requiredRole: 'scanner' },
    loadComponent: () =>
      import('./core/layout/scanner-shell/scanner-shell').then((m) => m.ScannerShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'events' },
      {
        path: 'events',
        title: 'Eventos de acceso | Bolexa',
        loadComponent: () => import('./features/scanner/events/events').then((m) => m.Events),
      },
      {
        path: 'events/:eventId',
        title: 'Resumen del evento | Bolexa',
        loadComponent: () =>
          import('./features/scanner/event-summary/event-summary').then((m) => m.EventSummary),
      },
      {
        path: 'events/:eventId/scanner',
        title: 'Escáner QR | Bolexa',
        loadComponent: () =>
          import('./features/scanner/scanner-page/scanner-page').then((m) => m.ScannerPage),
      },
      {
        path: 'events/:eventId/attendees',
        title: 'Búsqueda manual | Bolexa',
        loadComponent: () =>
          import('./features/scanner/attendees/attendees').then((m) => m.Attendees),
      },
      {
        path: 'events/:eventId/stats',
        title: 'Control de ingresos | Bolexa',
        loadComponent: () => import('./features/scanner/stats/stats').then((m) => m.Stats),
      },
    ],
  },
  {
    path: '**',
    title: 'Página no encontrada | Bolexa',
    loadComponent: () => import('./shared/ui/not-found/not-found').then((m) => m.NotFound),
  },
];
