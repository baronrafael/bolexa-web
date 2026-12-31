import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { MockAuth } from './mock-auth';
import { demoRoleGuard } from './demo-role-guard';

describe('demoRoleGuard', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('allows matching when the current demo role matches the required role', () => {
    TestBed.inject(MockAuth).switchRole('organizer');

    const result = TestBed.runInInjectionContext(() =>
      demoRoleGuard(
        { data: { requiredRole: 'organizer' } },
        [],
        TestBed.inject(Router).routerState.snapshot.root,
      ),
    );

    expect(result).toBe(true);
  });

  it('redirects to access denied when the current demo role does not match', () => {
    TestBed.inject(MockAuth).switchRole('consumer');

    const result = TestBed.runInInjectionContext(() =>
      demoRoleGuard(
        { data: { requiredRole: 'scanner' } },
        [],
        TestBed.inject(Router).routerState.snapshot.root,
      ),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/access-denied?requiredRole=scanner',
    );
  });

  it('redirects consumer-only routes when the current demo role is not consumer', () => {
    TestBed.inject(MockAuth).switchRole('organizer');

    const result = TestBed.runInInjectionContext(() =>
      demoRoleGuard(
        { data: { requiredRole: 'consumer' } },
        [],
        TestBed.inject(Router).routerState.snapshot.root,
      ),
    );

    expect(result).toBeInstanceOf(UrlTree);
    expect(TestBed.inject(Router).serializeUrl(result as UrlTree)).toBe(
      '/access-denied?requiredRole=consumer',
    );
  });
});
