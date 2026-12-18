import jsQR from 'jsqr';
import { createTicketQr } from './qr-ticket-card';
describe('Ticket QR', () => {
  it('round-trips the exact token through the scanner decoder', () => {
    const token = 'BLX-TICKET_12AB3456';
    const code = createTicketQr(token);
    const count = code.getModuleCount();
    const width = (count + 8) * 5;
    const pixels = new Uint8ClampedArray(width * width * 4).fill(255);
    for (let y = 0; y < count * 5; y++)
      for (let x = 0; x < count * 5; x++) {
        if (code.isDark(Math.floor(y / 5), Math.floor(x / 5))) {
          const offset = ((y + 20) * width + x + 20) * 4;
          pixels.fill(0, offset, offset + 3);
        }
      }
    expect(jsQR(pixels, width, width)?.data).toBe(token);
  });
});
