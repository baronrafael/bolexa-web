import { securityRoutes } from './features/consumer/security/routes';
import { profileRoutes } from './features/consumer/profile/profile.routes';
import { inject } from '@angular/core';
import { MockDatabase } from './data-access/mock/mock-database';
import { demoEnabled } from './core/demo/mode';
import { CanMatchFn, Router, Routes } from '@angular/router';
import { demoRoleGuard, navigationRole } from './core/auth/demo-role-guard';
import { purchasePages, seatedSlug } from './core/navigation/purchase-pages';

// A queued sale keeps the public URL, filters and basket. Confirmations never queue.
const queuedSale: CanMatchFn = (_, [section, key]) =>
  navigationRole() === 'consumer' &&
  inject(MockDatabase)
    .state()
    .events.some(
      (e) => e.requiresQueue && (section.path === 'events' ? e.slug : e.id) === key.path,
    );

type PurchaseView = { canLeave?: () => boolean };
const leavePurchase = (page: PurchaseView) => page?.canLeave?.() ?? true;

const queue = {
  canDeactivate: [leavePurchase],
  canMatch: [queuedSale],
  data: { purchaseBar: true },
  pathMatch: 'full' as const,
  loadComponent: purchasePages.queue,
};

const entry = () => import('./core/demo/demo-entry/demo-entry').then((m) => m.DemoEntry);
const demoRoutes: Routes = demoEnabled
  ? [
      // Ask once per document. Returning to "/" via Inicio stays in the current role.
      {
        path: '',
        pathMatch: 'full',
        canMatch: [() => !inject(Router).navigated],
        loadComponent: entry,
        title: 'Elige tu rol | Bolexa',
      },
      { path: 'demo', loadComponent: entry, title: 'Elige tu rol | Bolexa' },
    ]
  : [];
export const routes: Routes = [
  ...demoRoutes,
  // The payment page owns its compact header. Admission and role checks still run first.
  { path: 'checkout/:eventId', title: 'Completa tu compra | Bolexa', ...queue },
  {
    path: 'checkout/:eventId',
    title: 'Completa tu compra | Bolexa',
    pathMatch: 'full',
    canDeactivate: [leavePurchase],
    canMatch: [demoRoleGuard],
    data: { requiredRole: 'consumer', purchaseBar: true },
    loadComponent: purchasePages.checkout,
  },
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
      {
        path: 'events/:eventSlug',
        canMatch: [(_, [, key]) => key.path === seatedSlug && navigationRole() === 'consumer'],
        loadComponent: purchasePages.seats,
        data: { purchaseBar: true },
      },
      {
        path: 'events/:eventSlug',
        loadComponent: purchasePages.event,
        data: { purchaseBar: true },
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
