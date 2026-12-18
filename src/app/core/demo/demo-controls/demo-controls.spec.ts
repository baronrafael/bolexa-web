import { demoRoleGuard } from '../../auth/demo-role-guard';
import { Router, provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { MockAuth } from '../../auth/mock-auth';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { DemoControls } from './demo-controls';

describe('DemoControls', () => {
  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [DemoControls],
      providers: [
        provideRouter([
          { path: '', component: DemoControls },
          { path: 'events', component: DemoControls },
          {
            path: 'scan/events/:eventId/scanner',
            canMatch: [demoRoleGuard],
            data: { requiredRole: 'scanner' },
            component: DemoControls,
          },
        ]),
      ],
    }).compileComponents();
  });

  it('opens a guarded scanner shortcut with the demo QR', async () => {
    const fixture = TestBed.createComponent(DemoControls);
    const auth = TestBed.inject(MockAuth);
    const router = TestBed.inject(Router);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    const buttons = Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button'));
    buttons.find((b) => b.textContent?.includes('Escanear QR'))!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/scan/events/event-caracas-music-fest/scanner?qr=BLX-CMF-GEN-1001');
    expect(auth.currentRole()).toBe('scanner');
  });

  it('resets demo data back to the seeded mock state', async () => {
    const database = TestBed.inject(MockDatabase);
    const auth = TestBed.inject(MockAuth);
    auth.switchRole('scanner');
    database.update((state) => {
      state.orders = [];
      state.events[0].title = 'Changed Event Title';
    });

    const fixture = TestBed.createComponent(DemoControls);
    fixture.detectChanges();

    const demoButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    demoButton.click();
    fixture.detectChanges();

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const resetButton = buttons.find((button) => button.textContent?.includes('Reiniciar demo'));

    expect(resetButton).toBeTruthy();
    resetButton!.click();
    fixture.detectChanges();

    expect(database.snapshot().orders).toHaveLength(0);
    expect(resetButton!.textContent).toContain('Confirmar reinicio');
    resetButton!.click();
    fixture.detectChanges();
    await fixture.whenStable();
    const state = database.snapshot();
    expect(state.orders).toHaveLength(2);
    expect(state.events[0].title).toBe('Caracas Music Fest');
    expect(auth.currentRole()).toBe('consumer');
    expect(fixture.nativeElement.textContent).not.toContain('Reiniciar demo');
  });

  it('closes the menu from the close button', () => {
    const fixture = TestBed.createComponent(DemoControls);
    fixture.detectChanges();

    const demoButton = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    demoButton.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Probar Bolexa');

    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button'),
    ) as HTMLButtonElement[];
    const closeButton = buttons.find((button) => button.textContent?.includes('Cerrar'));

    expect(closeButton).toBeTruthy();
    closeButton!.click();
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('Probar Bolexa');
  });
});
