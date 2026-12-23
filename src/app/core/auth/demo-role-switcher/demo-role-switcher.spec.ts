import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { DemoRoleSwitcher } from './demo-role-switcher';
import { DemoNavigation } from '../demo-navigation';
import { demoRoleGuard } from '../demo-role-guard';
import { MockAuth } from '../mock-auth';

describe('DemoRoleSwitcher', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DemoRoleSwitcher],
      providers: [
        provideRouter([
          { path: 'events', component: DemoRoleSwitcher },
          { path: 'profile', component: DemoRoleSwitcher, canDeactivate: [() => false] },
          {
            path: 'scan/events',
            component: DemoRoleSwitcher,
            canMatch: [demoRoleGuard],
            data: { requiredRole: 'scanner' },
          },
        ]),
      ],
    }).compileComponents();
  });

  it('closes the menu and navigates after selecting an area', async () => {
    const fixture = TestBed.createComponent(DemoRoleSwitcher);
    const auth = TestBed.inject(MockAuth);
    const router = TestBed.inject(Router);

    fixture.detectChanges();

    const trigger = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Carlos Entrada');

    const options = Array.from(
      fixture.nativeElement.querySelectorAll('[role="menuitemradio"]'),
    ) as HTMLButtonElement[];
    const scannerOption = options.find((option) => option.textContent?.includes('Carlos Entrada'));

    expect(scannerOption).toBeTruthy();
    scannerOption!.click();
    fixture.detectChanges();

    await fixture.whenStable();
    expect(auth.currentRole()).toBe('scanner');
    expect(router.url).toBe('/scan/events');
    expect(fixture.nativeElement.querySelector('[role="menuitemradio"]')).toBeNull();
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
  it('supports arrow keys and returns focus to the trigger on Escape', () => {
    const fixture = TestBed.createComponent(DemoRoleSwitcher);
    fixture.detectChanges();
    const trigger = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    trigger.click();
    fixture.detectChanges();
    const options = fixture.nativeElement.querySelectorAll('[role=menuitemradio]');
    options[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(options[1]);
    options[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
});
