import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { MockAuth } from '../../../core/auth/mock-auth';
import { ScannerRepository } from '../../../data-access/repositories/scanner-repository';
import { ScannerPage } from './scanner-page';
import { QrReader } from './qr-reader';

describe('Gate scanner', () => {
  afterEach(() => vi.restoreAllMocks());
  it('requires confirmation, releases controls before the count reloads, and rejects a repeat', async () => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: ':eventId', component: ScannerPage }])],
    });
    TestBed.inject(MockAuth).switchRole('scanner');
    const repo = TestBed.inject(ScannerRepository);
    const harness = await RouterTestingHarness.create(
      '/event-caracas-music-fest?qr=BLX-CMF-GEN-1001',
    );
    const page = harness.routeNativeElement!;
    const button = (text: string) =>
      Array.from(page.querySelectorAll('button')).find((b) => b.textContent.includes(text));
    const wait = (text: string) =>
      vi.waitFor(
        () => {
          harness.detectChanges();
          expect(page.textContent).toContain(text);
        },
        { timeout: 3000 },
      );
    await wait('Validar código');
    const commit = vi.spyOn(repo, 'checkIn');
    const start = vi.spyOn(QrReader.prototype, 'start').mockResolvedValue(undefined);
    button('Validar código')!.click();
    await wait('Falta confirmar');
    expect(commit).not.toHaveBeenCalled();
    const refresh = vi
      .spyOn(repo, 'getEventSummary')
      .mockImplementationOnce(() => new Promise(() => {}));
    button('Confirmar ingreso')!.click();
    button('Confirmar ingreso')!.click();
    await wait('Ingreso registrado');
    expect(refresh).toHaveBeenCalledOnce();
    expect(commit).toHaveBeenCalledOnce();
    expect(start).not.toHaveBeenCalled();
    button('Escanear siguiente')!.click();
    harness.detectChanges();
    expect(start).toHaveBeenCalledOnce();
    const input = page.querySelector<HTMLInputElement>('#code')!;
    input.value = 'BLX-CMF-GEN-1001';
    input.dispatchEvent(new Event('input'));
    button('Validar código')!.click();
    await wait('Ya usado');
    expect(button('Confirmar ingreso')).toBeUndefined();
    expect(commit).toHaveBeenCalledOnce();
  });
});
