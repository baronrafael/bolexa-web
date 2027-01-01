import type { Page } from '@playwright/test';
import qrcode from 'qrcode-generator';

// The Windows WebKit build has no MediaStream or canvas.captureStream.
// Feed its real video element a silent clip with a blank frame followed
// by the same demo pass as the canvas camera (BLX-CMF-GEN-1001).
async function recordedCamera(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        async getUserMedia() {
          const video = document.querySelector<HTMLVideoElement>('app-qr-reader video')!;
          const play = video.play.bind(video);
          const track = Object.assign(new EventTarget(), {
            readyState: 'live',
            stop() {
              this.readyState = 'ended';
              video.pause();
            },
          });
          Object.defineProperty(document, 'testCameraState', { get: () => track.readyState });
          Object.defineProperty(video, 'srcObject', {
            configurable: true,
            set(stream) {
              if (stream) video.src = '/test-camera.mp4';
              else video.pause();
            },
          });
          // Keep the first blank frame still until the test has checked the guide.
          video.play = async () => {
            await play();
            video.pause();
          };
          document.addEventListener('show-test-qr', () => void play(), { once: true });
          return { getTracks: () => [track], getVideoTracks: () => [track] };
        },
      },
    });
  });
}

export async function provideTestCamera(page: Page, code: string) {
  if (
    !(await page.evaluate(() => typeof HTMLCanvasElement.prototype.captureStream === 'function'))
  ) {
    return recordedCamera(page);
  }
  const qr = qrcode(0, 'M');
  qr.addData(code);
  qr.make();
  await page.addInitScript(
    (url) => {
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          async getUserMedia() {
            const canvas = document.createElement('canvas');
            const image = new Image();
            image.src = url;
            await image.decode();
            const portrait = innerWidth < 640;
            canvas.width = portrait ? 360 : 640;
            canvas.height = portrait ? 640 : 360;
            // Publish each scene explicitly. A timed stream can drop the second
            // drawing when the QR is presented immediately after the first frame.
            const stream = canvas.captureStream(12);
            const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack;
            Object.defineProperty(document, 'testCameraState', { get: () => track.readyState });
            const ctx = canvas.getContext('2d')!;
            ctx.fillStyle = '#666';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            track.requestFrame?.();
            document.addEventListener(
              'show-test-qr',
              () => {
                ctx.drawImage(
                  image,
                  (canvas.width - image.width) / 2,
                  (canvas.height - image.height) / 2,
                );
                track.requestFrame?.();
              },
              { once: true },
            );
            return stream;
          },
        },
      });
    },
    qr.createDataURL(8, 32),
  );
}
