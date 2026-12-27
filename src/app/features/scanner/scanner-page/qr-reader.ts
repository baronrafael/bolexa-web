import {
  Component,
  ChangeDetectionStrategy,
  ElementRef,
  viewChild,
  signal,
  input,
  output,
  OnDestroy,
} from '@angular/core';

@Component({
  host: { '(document:visibilitychange)': 'onVisibility()' },
  selector: 'app-qr-reader',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './qr-reader.scss',
  template: `
    <div class="preview" [hidden]="!active()">
      <div class="feed">
        <video
          #video
          muted
          playsinline
          [hidden]="!active()"
          aria-label="Cámara para leer la entrada"
        ></video>
        <span aria-hidden="true" class="guide"><span class="frame"></span></span>
      </div>
      <p role="status">{{ ready() ? 'Centra el QR en el recuadro' : 'Esperando la cámara…' }}</p>
    </div>
    <button
      type="button"
      class="btn mt-3 min-h-14 w-full"
      [class.btn-primary]="!manual() && !active()"
      [class.btn-outline]="manual() || active()"
      (click)="active() ? stop() : start()"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        width="22"
        height="22"
        stroke="currentColor"
        stroke-width="1.8"
        fill="none"
        stroke-linejoin="round"
      >
        <path d="M3 6h4l2-3h6l2 3h4v14H3z" />
        <circle cx="12" cy="13" r="4" />
      </svg>
      {{ active() ? 'Cerrar cámara' : 'Abrir cámara' }}
    </button>
    <label class="btn btn-ghost text-link mt-1 w-full relative focus-within:ring-2">
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        width="20"
        height="20"
        stroke="currentColor"
        fill="none"
        stroke-width="1.7"
        stroke-linejoin="round"
      >
        <rect x="3" y="4" width="18" height="16" rx="3" />
        <circle cx="9" cy="9" r="1.5" />
        <path d="m4 17 5-4 3 2 4-4 5 5" />
      </svg>
      Leer QR desde una imagen
      <input
        type="file"
        accept="image/*"
        class="absolute inset-0 w-full cursor-pointer opacity-0"
        (change)="readFile($event)"
    /></label>
    @if (error()) {
      <p class="mt-3 text-sm text-warning" role="alert">{{ error() }}</p>
    }
  `,
})
export class QrReader implements OnDestroy {
  readonly manual = input(false);
  readonly scanned = output<string>();
  protected readonly active = signal(false);
  protected readonly ready = signal(false);
  protected readonly error = signal('');
  private readonly video = viewChild<ElementRef<HTMLVideoElement>>('video');
  private stream?: MediaStream;
  private timer?: ReturnType<typeof setTimeout>;
  private generation = 0;
  private readonly canvas = document.createElement('canvas');
  private worker?: Worker;
  private workerFailed = false;
  private cancelFrame?: () => void;

  // The camera loop awaits each frame, so only one request can be in flight.
  private readFrame(pixels: ImageData) {
    const worker = (this.worker ??= new Worker(new URL('./qr-decoder.worker', import.meta.url), {
      type: 'module',
    }));
    return new Promise<string | undefined>((resolve, reject) => {
      this.cancelFrame = () => resolve(undefined);
      worker.onmessage = ({ data }: MessageEvent<string | undefined>) => resolve(data);
      worker.onmessageerror = worker.onerror = reject;
      worker.postMessage(pixels, [pixels.data.buffer]);
    });
  }

  private async decode(source: CanvasImageSource, width: number, height: number) {
    const scale = Math.min(1, 1024 / Math.max(width, height));
    const canvas = this.canvas;
    const w = Math.max(1, Math.round(width * scale));
    const h = Math.max(1, Math.round(height * scale));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(source, 0, 0, w, h);
    if (!this.workerFailed && typeof Worker !== 'undefined') {
      try {
        return await this.readFrame(ctx.getImageData(0, 0, w, h));
      } catch {
        this.workerFailed = true;
        this.worker?.terminate();
        this.worker = undefined;
      }
    }
    // A restrictive browser may block workers. Read again after a transferred buffer.
    const pixels = ctx.getImageData(0, 0, w, h);
    const { default: jsQR } = await import('jsqr');
    return jsQR(pixels.data, pixels.width, pixels.height)?.data;
  }

  protected async readFile(event: Event) {
    this.stop();
    const id = this.generation;
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    this.error.set('');
    try {
      const image = await createImageBitmap(file);
      try {
        if (id !== this.generation) return;
        const code = await this.decode(image, image.width, image.height);
        if (id !== this.generation) return;
        if (code) this.scanned.emit(code);
        else this.error.set('No se detectó un QR. Prueba con una imagen más nítida.');
      } finally {
        image.close();
      }
    } catch {
      if (id === this.generation)
        this.error.set('No se pudo leer la imagen. Ingresa el código manualmente.');
    }
  }

  async start() {
    if (document.hidden) return;
    this.stop();
    const id = this.generation;
    this.error.set('');
    this.active.set(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      if (id !== this.generation) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      this.stream = stream;
      const video = this.video()!.nativeElement;
      video.srcObject = stream;
      await video.play();
      if (id !== this.generation) return;
      this.ready.set(true);
      video.closest('.preview')?.scrollIntoView?.({ block: 'nearest' });
      stream.getVideoTracks?.()[0]?.addEventListener('ended', () => this.fail(id), { once: true });
      const scan = async () => {
        if (id !== this.generation) return;
        try {
          const code =
            video.readyState >= 2
              ? await this.decode(video, video.videoWidth, video.videoHeight)
              : null;
          if (id !== this.generation) return;
          if (code) {
            this.stop();
            this.scanned.emit(code);
            return;
          }
          this.timer = setTimeout(scan, 220);
        } catch {
          this.fail(id);
        }
      };
      await scan();
    } catch {
      this.fail(id);
    }
  }
  private fail(id: number) {
    if (id !== this.generation) return;
    this.stop();
    this.error.set(
      'No se pudo usar la cámara. Revisa los permisos o ingresa el código manualmente.',
    );
  }
  protected onVisibility() {
    if (document.hidden) this.stop();
  }
  stop() {
    this.generation++;
    clearTimeout(this.timer);
    this.cancelFrame?.();
    this.cancelFrame = undefined;
    this.worker?.terminate();
    this.worker = undefined;
    this.stream?.getTracks().forEach((track) => track.stop());
    this.stream = undefined;
    const video = this.video()?.nativeElement;
    if (video) video.srcObject = null;
    this.ready.set(false);
    this.active.set(false);
  }
  ngOnDestroy() {
    this.stop();
  }
}
