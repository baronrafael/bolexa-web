import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { Attendees } from './attendees';

describe('Manual entry', () => {
  const id = 'event-caracas-music-fest';
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: ':eventId', component: Attendees }])],
    });
    TestBed.inject(MockAuth).switchRole('scanner');
  });
  async function open() {
    const harness = await RouterTestingHarness.create('/' + id);
    const page = harness.routeNativeElement!;
    const wait = async (text: string) =>
      vi.waitFor(
        () => {
          harness.detectChanges();
          expect(page.textContent).toContain(text);
        },
        { timeout: 2500 },
      );
    const click = (text: string) => {
      Array.from(page.querySelectorAll('button'))
        .find((b) => b.textContent.includes(text))!
        .click();
      harness.detectChanges();
    };
    await wait('BLX-CMF-GEN-1001');
    click('BLX-CMF-GEN-1001');
    click('Validar entrada');
    return { page, wait, click, harness };
  }
  it('never shows success when a second operator already admitted the holder', async () => {
    const { page, wait, click } = await open();
    await wait('Confirmar ingreso');
    await TestBed.inject(ScannerRepository).checkIn(id, 'BLX-CMF-GEN-1001', 'user-carlos-entrada');
    click('Confirmar ingreso');
    await wait('Ya usado');
    expect(page.textContent).not.toContain('Ingreso registrado');
    expect(page.textContent).not.toContain('Confirmar ingreso');
  });
  it('ignores validation for the previous selection', async () => {
    const repo = TestBed.inject(ScannerRepository);
    const original = repo.validateTicket.bind(repo);
    const validate = vi.spyOn(repo, 'validateTicket').mockImplementation(original);
    const { page, click, harness } = await open();
    click('BLX-CMF-GEN-1002');
    await validate.mock.results[0].value;
    harness.detectChanges();
    expect(page.querySelector('aside')?.textContent).toContain('ticket-1002');
    expect(page.textContent).not.toContain('Confirmar ingreso');
  });
});
