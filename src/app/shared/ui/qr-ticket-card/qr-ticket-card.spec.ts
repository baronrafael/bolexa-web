import jsQR from 'jsqr-es6';
import { createTicketQr } from './qr-ticket-card';
describe('Ticket QR', () => {
  it.each([
    { image: 'normal', inverted: false, rotate: false },
    { image: 'inverted and rotated', inverted: true, rotate: true },
  ])('recovers the exact token for the $image QR', ({ inverted, rotate }) => {
    const token = 'BLX-TICKET_12AB3456';
    const code = createTicketQr(token);
    const count = code.getModuleCount();
    const width = (count + 8) * 5;
    const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
    if (inverted) {
      for (let i = 0; i < pixels.length; i += 4) pixels.fill(0, i, i + 3);
    }
    for (let y = 0; y < count * 5; y++)
      for (let x = 0; x < count * 5; x++) {
        if (code.isDark(Math.floor(y / 5), Math.floor(x / 5))) {
          const col = rotate ? width - 1 - (y + 20) : x + 20;
          const row = rotate ? x + 20 : y + 20;
          const offset = (row * width + col) * 4;
          pixels.fill(inverted ? 255 : 0, offset, offset + 3);
        }
      }
    expect(jsQR(pixels, width, width)?.data).toBe(token);
  });

  it('does not report a ticket on a blank camera frame', () => {
    const pixels = new Uint8ClampedArray(320 * 180 * 4).fill(255);
    expect(jsQR(pixels, 320, 180)).toBeNull();
  });
});
