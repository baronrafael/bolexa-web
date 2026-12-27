import type { Routes } from '@angular/router';
const incidentForm = () => import('./new-incident').then((m) => m.NewIncident);

export const securityRoutes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Centro de seguridad | Bolexa',
    loadComponent: () => import('./security-center').then((m) => m.SecurityCenter),
  },
  {
    path: 'report',
    title: 'Denunciar una página | Bolexa',
    loadComponent: incidentForm,
    data: { site: true },
  },
  { path: 'new', title: 'Nueva incidencia | Bolexa', loadComponent: incidentForm },
  {
    path: 'history',
    title: 'Historial de titularidad | Bolexa',
    loadComponent: () => import('./ownership-history').then((m) => m.OwnershipHistory),
  },
  {
    path: 'incidents/:id',
    title: 'Detalle de incidencia | Bolexa',
    loadComponent: () => import('./incident-detail').then((m) => m.IncidentDetail),
  },
];
