import { UserRole } from '../../data-access/models';

export type AppArea = Exclude<UserRole, 'admin' | 'visitor'>;

export const DEFAULT_ROUTE_BY_ROLE: Record<UserRole, string> = {
  consumer: '/events',
  organizer: '/organizer/dashboard',
  scanner: '/scan/events',
  admin: '/',
  visitor: '/',
};

export const APP_AREAS: AppArea[] = ['consumer', 'organizer', 'scanner'];
