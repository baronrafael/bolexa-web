import type { Routes } from '@angular/router';
import { demoRoleGuard } from '../../../core/auth/demo-role-guard';
import type { ProfileEditor } from './profile-editor';

const editor = {
  canMatch: [demoRoleGuard],
  canDeactivate: [(component: ProfileEditor) => component.canLeave()],
  loadComponent: () => import('./profile-editor').then((m) => m.ProfileEditor),
};

export const profileRoutes: Routes = [
  {
    path: 'profile',
    canMatch: [demoRoleGuard],
    title: 'Perfil | Bolexa',
    loadComponent: () => import('./profile').then((m) => m.Profile),
  },
  {
    ...editor,
    path: 'profile/edit',
    title: 'Editar datos | Bolexa',
    data: { requiredRole: 'consumer' },
  },
  {
    ...editor,
    path: 'profile/payment',
    title: 'Pago preferido | Bolexa',
    data: { requiredRole: 'consumer', payment: true },
  },
];
