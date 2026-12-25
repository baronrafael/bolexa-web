import type { Routes } from '@angular/router';
import { SecurityCenter } from './security-center';
import { NewIncident } from './new-incident';
import { IncidentDetail } from './incident-detail';
import { OwnershipHistory } from './ownership-history';

export const securityRoutes: Routes = [
  { path: '', pathMatch: 'full', title: 'Centro de seguridad | Bolexa', component: SecurityCenter },
  {
    path: 'report',
    title: 'Denunciar una página | Bolexa',
    component: NewIncident,
    data: { site: true },
  },
  { path: 'new', title: 'Nueva incidencia | Bolexa', component: NewIncident },
  { path: 'history', title: 'Historial de titularidad | Bolexa', component: OwnershipHistory },
  { path: 'incidents/:id', title: 'Detalle de incidencia | Bolexa', component: IncidentDetail },
];
