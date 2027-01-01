import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { UserRole } from '../../data-access/models';
import { DemoTransition } from './demo-transition';
import { MockAuth } from './mock-auth';

export function navigationRole() {
  const auth = inject(MockAuth);
  const info = inject(Router).currentNavigation()?.extras.info;
  return info instanceof DemoTransition
    ? auth.demoUsers().find((u) => u.id === info.userId)?.role
    : auth.currentRole();
}
export const demoRoleGuard: CanMatchFn = (route) => {
  const requiredRole = route.data?.['requiredRole'] as UserRole | undefined;
  const role = navigationRole();
  if (role && role !== 'visitor' && (!requiredRole || role === requiredRole)) {
    return true;
  }

  return inject(Router).createUrlTree(['/access-denied'], {
    queryParams: { requiredRole: requiredRole ?? 'consumer' },
  });
};
