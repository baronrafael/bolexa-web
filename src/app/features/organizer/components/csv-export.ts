import { ChangeDetectionStrategy, Component, input, linkedSignal } from '@angular/core';

export type CsvRows = (string | number)[][];

export function encodeCsv(rows: CsvRows): string {
  return (
    '\uFEFF' +
    rows
      .map((row) =>
        row
          .map((value) => {
            const text = String(value);
            const safe = typeof value === 'string' && /^\s*[=+@-]/.test(text) ? "'" + text : text;
            return '"' + safe.replaceAll('"', '""') + '"';
          })
          .join(','),
      )
      .join('\r\n')
  );
}

@Component({
  selector: 'app-csv-export',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button
      type="button"
      class="btn btn-outline min-h-11"
      [disabled]="rows().length < 2"
      (click)="download()"
    >
      Exportar CSV
    </button>
    <span class="block text-sm mt-1 text-muted" role="status">{{ notice() }}</span>
  `,
})
export class CsvExport {
  readonly rows = input.required<CsvRows>();
  readonly filename = input.required<string>();
  protected readonly notice = linkedSignal({ source: this.rows, computation: (): string => '' });
  protected download(): void {
    let url: string | undefined;
    try {
      const link = document.createElement('a');
      url = URL.createObjectURL(
        new Blob([encodeCsv(this.rows())], { type: 'text/csv;charset=utf-8' }),
      );
      link.href = url;
      link.download = 'bolexa-' + this.filename() + '.csv';
      link.click();
      this.notice.set('Descarga iniciada');
    } catch {
      this.notice.set('No se pudo descargar el archivo. Inténtalo de nuevo.');
    } finally {
      if (url) {
        const href = url;
        setTimeout(() => URL.revokeObjectURL(href), 1000);
      }
    }
  }
}
