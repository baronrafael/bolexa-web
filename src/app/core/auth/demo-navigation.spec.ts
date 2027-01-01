import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { DemoEntry } from '../demo/demo-entry/demo-entry';
import { DemoNavigation } from './demo-navigation';
import { demoRoleGuard } from './demo-role-guard';
import { MockAuth } from './mock-auth';

describe('DemoNavigation', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DemoEntry],
      providers: [
        provideRouter([
          { path: 'events', component: DemoEntry },
          { path: 'profile', component: DemoEntry, canDeactivate: [() => false] },
          {
            path: 'scan/events',
            component: DemoEntry,
            canMatch: [demoRoleGuard],
            data: { requiredRole: 'scanner' },
          },
        ]),
      ],
    }).compileComponents();
  });

  it('switches profiles even when the catalog URL stays the same', async () => {
    const router = TestBed.inject(Router);
    const auth = TestBed.inject(MockAuth);
    const nav = TestBed.inject(DemoNavigation);
    auth.switchRole('scanner');
    await router.navigateByUrl('/events');
    const buyer = auth.demoUsers().find((u) => u.role === 'consumer')!;
    expect(await nav.go(buyer.id, '/events')).toBe(true);
    expect(auth.currentRole()).toBe('consumer');
  });

  it('keeps the active profile and data when leaving is cancelled', async () => {
    const router = TestBed.inject(Router);
    const auth = TestBed.inject(MockAuth);
    const nav = TestBed.inject(DemoNavigation);
    await router.navigateByUrl('/profile');
    const scanner = auth.demoUsers().find((u) => u.role === 'scanner')!;
    expect(await nav.go(scanner.id, '/scan/events')).toBe(false);
    expect(router.url).toBe('/profile');
    expect(auth.currentRole()).toBe('consumer');
  });
});
