import { inject } from '@angular/core';
import { CanMatchFn, Router } from '@angular/router';
import { UserRole } from '../../data-access/models';
import { DemoTransition } from './demo-navigation';
import { MockAuth } from './mock-auth';

export const demoRoleGuard: CanMatchFn = (route) => {
  const requiredRole = route.data?.['requiredRole'] as UserRole | undefined;

  const auth = inject(MockAuth);
  const info = inject(Router).currentNavigation()?.extras.info;
  const role =
    info instanceof DemoTransition
      ? auth.demoUsers().find((u) => u.id === info.userId)?.role
      : auth.currentRole();
  if (!requiredRole || role === requiredRole) {
    return true;
  }

  return inject(Router).createUrlTree(['/access-denied'], {
    queryParams: { requiredRole },
  });
};
