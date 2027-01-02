import type { ReceiptData } from './receipt-data';
import { receiptPdf } from './receipt-pdf';

addEventListener('message', async ({ data }: MessageEvent<ReceiptData>) => {
  try {
    postMessage(await receiptPdf(data));
  } catch {
    postMessage(null);
  }
});
