/// <reference path="./pdf-lib.d.ts" />
import { PDFDocument, StandardFonts, rgb, type PDFPage } from 'pdf-lib/dist/pdf-lib.esm.js';
import { formatMoneyEsVe } from '../../../shared/formatting/formatters';
import type { ReceiptData } from './receipt-data';

// Loaded on demand. Receipts only describe the purchase, including older fee schedules.
export async function receiptPdf(data: ReceiptData) {
  const doc = await PDFDocument.create();
  doc.setTitle('Recibo de compra · Bolexa');
  doc.setAuthor('Bolexa');
  doc.setLanguage('es-VE');
  const regular = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const chars = new Set(regular.getCharacterSet());
  const ink = rgb(0.028, 0.086, 0.098),
    muted = rgb(0.26, 0.36, 0.37),
    mint = rgb(0.32, 0.93, 0.73);
  const money = (n: number) => formatMoneyEsVe(n, data.currency);
  const clean = (s: string) =>
    Array.from(s.normalize('NFC').replace(/\s+/gu, ' '), (ch) =>
      chars.has(ch.codePointAt(0)!) ? ch : '?',
    ).join('');
  let page: PDFPage;
  let y = 0;
  function text(s: string, size = 12, font = regular, color = ink, right = false) {
    const line = clean(s);
    page.drawText(line, {
      x: right ? 549 - font.widthOfTextAtSize(line, size) : 46,
      y,
      font,
      size,
      color,
    });
  }
  function nextPage() {
    page = doc.addPage([595, 842]);
    page.drawRectangle({ x: 0, y: 758, width: 595, height: 84, color: ink });
    y = 790;
    text('Bolexa', 26, bold, mint);
    text('Demo sin cargos', 12, regular, rgb(1, 1, 1), true);
    y = 41;
    text('Para ingresar al evento, abre tu entrada en Bolexa.', 10, regular, muted);
    text('Pág. ' + doc.getPageCount(), 10, regular, muted, true);
    y = 715;
  }
  function space(height: number) {
    if (y < 78 + height) nextPage();
  }
  function rule() {
    space(25);
    page.drawLine({
      start: { x: 46, y },
      end: { x: 549, y },
      thickness: 1,
      color: rgb(0.79, 0.85, 0.85),
    });
    y -= 26;
  }
  function row(label: string, value = '', size = 12, strong = false) {
    const font = strong ? bold : regular;
    const room = 503 - (value ? font.widthOfTextAtSize(clean(value), size) + 22 : 0);
    let line = '';
    const flush = () => {
      space(size + 9);
      text(line, size, font, strong ? ink : muted);
      if (value) text(value, size, font, ink, true);
      value = '';
      line = '';
      y -= size + 9;
    };
    for (const word of clean(label).split(' ')) {
      if (line && font.widthOfTextAtSize(line + ' ' + word, size) > room) flush();
      if (line) line += ' ';
      for (const ch of word) {
        if (font.widthOfTextAtSize(line + ch, size) > room) flush();
        line += ch;
      }
    }
    flush();
  }
  nextPage();
  row('Recibo de compra', '', 24, true);
  row('Orden ' + data.id, '', 11);
  y -= 15;
  row(data.title, '', 18, true);
  if (data.starts) row(data.starts);
  if (data.venue) row(data.venue);
  y -= 10;
  rule();
  row('Entradas', 'Sin servicio', 12, true);
  for (const item of data.items)
    row(item.quantity + ' × ' + item.label, money(item.quantity * item.unitPrice));
  y -= 12;
  space(186);
  rule();
  row('Subtotal', money(data.subtotal));
  row('Servicio Bolexa', money(data.fees));
  y -= 9;
  row('Total pagado', money(data.total), 18, true);
  y -= 12;
  rule();
  row('Método de pago', data.method);
  row('Fecha de compra', data.date);
  const bytes = await doc.save();
  return new Blob([new Uint8Array(bytes)], { type: 'application/pdf' });
}
