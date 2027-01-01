import { demoRoleGuard } from '../../auth/demo-role-guard';
import { Router, provideRouter } from '@angular/router';
import { TestBed } from '@angular/core/testing';
import { MockAuth } from '../../auth/mock-auth';
import { MockDatabase } from '../../../data-access/mock/mock-database';
import { DemoControls } from './demo-controls';

describe('DemoControls', () => {
  beforeEach(async () => {
    localStorage.clear();
    // jsdom does not implement modal dialogs. Real focus and dismissal are covered by Playwright.
    HTMLDialogElement.prototype.showModal ??= function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close ??= function () {
      this.open = false;
    };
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
    buttons.find((b) => b.textContent?.includes('Entrar como personal de acceso'))!.click();
    await fixture.whenStable();
    expect(router.url).toBe('/scan/events/event-caracas-music-fest/scanner?qr=BLX-CMF-GEN-1001');
    expect(auth.currentRole()).toBe('scanner');
  });

  it.each([true, false])(
    'restores the fixture and reports whether the reset persisted (%s)',
    async (persisted) => {
      const database = TestBed.inject(MockDatabase);
      const auth = TestBed.inject(MockAuth);
      auth.switchRole('scanner');
      database.update((state) => {
        state.orders = [];
        state.events[0].title = 'Changed Event Title';
      });

      const fixture = TestBed.createComponent(DemoControls);
      fixture.detectChanges();

      const btn = (label: string) =>
        Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).find(
          (b) => b.textContent?.trim() === label,
        )!;
      btn('Reiniciar demo').click();
      btn('Cancelar').click();
      expect(database.snapshot().orders).toHaveLength(0);
      expect(auth.currentRole()).toBe('scanner');
      btn('Reiniciar demo').click();
      vi.spyOn(database, 'whenSaved').mockResolvedValue(persisted);
      btn('Confirmar reinicio').click();
      await fixture.whenStable();
      fixture.detectChanges();
      const state = database.snapshot();
      expect(state.orders).toHaveLength(2);
      expect(state.events[0].title).toBe('Caracas Music Fest');
      expect(auth.currentRole()).toBe('visitor');
      expect(fixture.nativeElement.querySelector('[role="status"]').textContent).toContain(
        persisted ? 'Demo reiniciada' : 'Se reinició esta pestaña',
      );
    },
  );
});
