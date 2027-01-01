import type { Routes } from '@angular/router';

export const scannerRoutes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'events' },
  {
    path: 'events',
    title: 'Eventos de acceso | Bolexa',
    loadComponent: () => import('./events/events').then((m) => m.Events),
  },
  {
    path: 'events/:eventId',
    title: 'Resumen del evento | Bolexa',
    loadComponent: () => import('./event-summary/event-summary').then((m) => m.EventSummary),
  },
  {
    path: 'events/:eventId/scanner',
    title: 'Escáner QR | Bolexa',
    loadComponent: () => import('./scanner-page/scanner-page').then((m) => m.ScannerPage),
  },
  {
    path: 'events/:eventId/attendees',
    title: 'Búsqueda manual | Bolexa',
    loadComponent: () => import('./attendees/attendees').then((m) => m.Attendees),
  },
  {
    path: 'events/:eventId/stats',
    title: 'Control de ingresos | Bolexa',
    loadComponent: () => import('./stats/stats').then((m) => m.Stats),
  },
];
