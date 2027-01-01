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
        loadComponent: () => import('./features/consumer/wallet').then((m) => m.MyTickets),
      },
      {
        path: 'my-tickets/:ticketId',
        title: 'Entrada QR | Bolexa',
        canMatch: [demoRoleGuard],
        data: { requiredRole: 'consumer' },
        loadComponent: () => import('./features/consumer/wallet').then((m) => m.TicketDetail),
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
    loadChildren: () =>
      import('./features/organizer/organizer.routes').then((m) => m.organizerRoutes),
  },
  {
    path: 'scan',
    canMatch: [demoRoleGuard],
    data: { requiredRole: 'scanner' },
    loadComponent: () =>
      import('./core/layout/scanner-shell/scanner-shell').then((m) => m.ScannerShell),
    loadChildren: () => import('./features/scanner/scanner.routes').then((m) => m.scannerRoutes),
  },
  {
    path: '**',
    title: 'Página no encontrada | Bolexa',
    loadComponent: () => import('./shared/ui/not-found/not-found').then((m) => m.NotFound),
  },
];
