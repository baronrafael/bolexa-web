import { TestBed } from '@angular/core/testing';
import { QrReader } from './qr-reader';

describe('QR reader', () => {
  afterEach(() => vi.unstubAllGlobals());
  it('offers manual entry after a camera permission failure', async () => {
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const fixture = TestBed.createComponent(QrReader);
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    page.querySelector('button')!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(getUserMedia).toHaveBeenCalledOnce();
    expect(page.querySelector('[role=alert]')?.textContent).toContain('manualmente');
    expect(page.querySelector('video')?.hidden).toBe(true);
    expect(page.querySelector('button')?.textContent).toContain('Abrir cámara');
  });
  it('releases a stream that arrives after cancellation', async () => {
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
    const fixture = TestBed.createComponent(QrReader);
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('button') as HTMLButtonElement;
    button.click();
    button.click();
    await fixture.whenStable();
    expect(stop).toHaveBeenCalledOnce();
  });
});
