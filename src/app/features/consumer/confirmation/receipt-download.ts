import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  input,
  linkedSignal,
} from '@angular/core';
import type { ReceiptData } from './receipt-data';

@Component({
  selector: 'app-receipt-download',
  templateUrl: './receipt-download.html',
  styleUrl: './receipt-actions.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceiptDownload {
  readonly receipt = input.required<ReceiptData>();
  private readonly destroyRef = inject(DestroyRef);
  protected readonly state = linkedSignal<ReceiptData, 'idle' | 'pending' | 'error'>({
    source: this.receipt,
    computation: () => 'idle',
  });
  protected async download() {
    if (this.state() === 'pending') return;
    const data = this.receipt();
    const current = () => !this.destroyRef.destroyed && data === this.receipt();
    this.state.set('pending');
    try {
      const pdf = await this.generate(data);
      if (!current()) return;
      const link = document.createElement('a');
      const url = URL.createObjectURL(pdf);
      try {
        link.href = url;
        link.download = 'Bolexa-' + data.id.replace(/[^\w-]/g, '_') + '.pdf';
        link.click();
        this.state.set('idle');
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    } catch {
      if (current()) this.state.set('error');
    }
  }

  // Start work only after the user asks. One worker belongs to one receipt.
  private async generate(data: ReceiptData) {
    const worker = new Worker(new URL('./receipt-pdf.worker', import.meta.url), { type: 'module' });
    let cancel = () => {};
    let timer: number | undefined;
    try {
      return await new Promise<Blob>((resolve, reject) => {
        const fail = () => reject(new Error('PDF unavailable'));
        cancel = this.destroyRef.onDestroy(fail);
        timer = window.setTimeout(fail, 30000);
        worker.onmessage = ({ data: pdf }) => (pdf instanceof Blob ? resolve(pdf) : fail());
        worker.onmessageerror = fail;
        worker.onerror = (event) => {
          event.preventDefault();
          fail();
        };
        worker.postMessage(data);
      });
    } finally {
      window.clearTimeout(timer);
      cancel();
      worker.terminate();
    }
  }
}
