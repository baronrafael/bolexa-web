import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { MockDatabase } from '../../../data-access/mock/mock-database';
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
  it('matches seat and holder in either order without admitting on Enter', async () => {
    const db = TestBed.inject(MockDatabase);
    db.update((state) => {
      state.tickets.find((t) => t.id === 'ticket-1001')!.seat = 'A-12';
    });
    const harness = await RouterTestingHarness.create('/' + id);
    const page = harness.routeNativeElement!;
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(page.querySelector('input[type=search]')).toBeTruthy();
    });
    const input = page.querySelector<HTMLInputElement>('input[type=search]')!;
    const search = (term: string) => {
      input.value = term;
      input.dispatchEvent(new Event('input'));
      harness.detectChanges();
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      harness.detectChanges();
    };
    const validate = vi.spyOn(TestBed.inject(ScannerRepository), 'validateTicket');
    search('Andrea');
    expect(validate).not.toHaveBeenCalled();
    search('A-12 pérez general');
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(page.textContent).toContain('Confirmar ingreso');
    });
    expect(validate).toHaveBeenCalledOnce();
    expect(page.querySelector('aside')!.textContent).toContain('A-12');
    expect(db.state().tickets.find((t) => t.id === 'ticket-1001')!.status).toBe('valid');
    Array.from(page.querySelectorAll('button'))
      .find((b) => b.textContent.includes('Volver a buscar'))!
      .click();
    expect(document.activeElement).toBe(input);
  });
  it('searches beyond the first page of results', async () => {
    TestBed.inject(MockDatabase).update((state) => {
      for (let i = 0; i < 35; i++)
        state.tickets.push({
          ...state.tickets[0],
          id: 'extra-' + i,
          qrCode: 'EXTRA-' + i,
          holderName: 'Visitante ' + i,
        });
    });
    const harness = await RouterTestingHarness.create('/' + id);
    const page = harness.routeNativeElement!;
    await vi.waitFor(() => {
      harness.detectChanges();
      expect(page.querySelectorAll('button[aria-pressed]')).toHaveLength(30);
    });
    const input = page.querySelector<HTMLInputElement>('input[type=search]')!;
    input.value = 'extra-34';
    input.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(page.querySelectorAll('button[aria-pressed]')).toHaveLength(1);
    expect(page.textContent).toContain('Visitante 34');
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
    await wait('ticket-1001');
    expect(page.textContent).not.toContain('BLX-CMF-GEN-1001');
    click('ticket-1001');
    click('Validar entrada');
    return { page, wait, click, harness };
  }
  it('never shows success when a second operator already admitted the holder', async () => {
    const { page, wait } = await open();
    await wait('Confirmar ingreso');
    await TestBed.inject(ScannerRepository).checkIn(id, 'BLX-CMF-GEN-1001', 'user-carlos-entrada');
    await wait('Ya usado');
    expect(page.textContent).not.toContain('Ingreso registrado');
    expect(page.textContent).not.toContain('Confirmar ingreso');
  });
  it('checks the original code again when an admission races a second operator', async () => {
    const repo = TestBed.inject(ScannerRepository);
    const { page, click, wait } = await open();
    await wait('Confirmar ingreso');
    const original = repo.checkIn.bind(repo);
    vi.spyOn(repo, 'checkIn').mockImplementationOnce(async (...args) => {
      await original(...args);
      return original(...args);
    });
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
    click('ticket-1002');
    await validate.mock.results[0].value;
    harness.detectChanges();
    expect(page.querySelector('aside')?.textContent).toContain('ticket-1002');
    expect(page.textContent).not.toContain('Confirmar ingreso');
  });
});
