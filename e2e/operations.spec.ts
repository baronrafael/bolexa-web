import { expect, test, type Page } from '@playwright/test';
import qrcode from 'qrcode-generator';

const gate = '/scan/events/event-caracas-music-fest';
const scanner = gate + '/scanner';
const code = 'BLX-CMF-GEN-1001';
const count = (page: Page) => page.getByRole('progressbar', { name: 'Entradas registradas' });
const result = (page: Page) => page.locator('app-scan-result-panel h2');
const confirm = (page: Page) => page.getByRole('button', { name: 'Confirmar ingreso' });

test('sales period survives reload and paid orders open in context', async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem('bolexa.current-user-id.v1', 'user-producciones-avila'),
  );
  await page.goto('/organizer/dashboard');
  await expect(page.locator('.metrics')).toContainText('3 entradas vendidas');
  const week = page.getByRole('button', { name: '7 días' });
  await week.click();
  await expect(page).toHaveURL(/dashboard\?period=7$/);
  await page.reload();
  await expect(week).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'Historial', exact: true }).click();
  await expect(page).toHaveURL(/dashboard$/);
  await expect(page.locator('.metrics')).toContainText('145,00');
  await page.locator('.sale').click();
  await expect(page).toHaveURL(/event-caracas-music-fest\/orders\?status=paid$/);
  await expect(page.locator('app-organizer-order-list-item')).toHaveCount(2);
});

test.describe('admission desk', () => {
  test.beforeEach(async ({ context }) => {
    await context.addInitScript(() =>
      localStorage.setItem('bolexa.current-user-id.v1', 'user-carlos-entrada'),
    );
  });

  test('the gate keeps distant event names and actions available while deferring their photos', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await page.goto('/scan/events');
    const events = page.locator('main article');
    await expect(events.first().locator('img')).toBeVisible();
    await expect(events.last().getByRole('heading')).toHaveText(/\S/);
    await expect(events.last().getByRole('link', { name: /Abrir escáner/ })).toBeAttached();
    await expect(events.last().locator('img')).toHaveCount(0);
    await events.last().scrollIntoViewIfNeeded();
    await expect(events.last().locator('img')).toBeVisible();
  });

  test('two tabs validate the same entry and only the first confirmation admits', async ({
    context,
    page,
  }) => {
    const other = await context.newPage();
    for (const tab of [page, other]) {
      await tab.goto(scanner);
      await expect(count(tab)).toHaveAttribute('aria-valuenow', '1');
      await tab.locator('#code').fill(code);
      await tab.locator('#code').press('Enter');
      await expect(result(tab)).toHaveText('Falta confirmar');
      await expect(count(tab)).toHaveAttribute('aria-valuenow', '1');
    }
    await confirm(page).click();
    await expect(result(page)).toHaveText('Ingreso registrado');
    await expect(count(other)).toHaveAttribute('aria-valuenow', '2');
    // The second desk should revoke the stale action without another click.
    await expect(result(other)).toHaveText('Ya usado');
    await expect(confirm(other)).toHaveCount(0);
    await other.getByRole('link', { name: 'Estadísticas', exact: true }).click();
    await expect(count(other)).toHaveAttribute('aria-valuenow', '2');
    await expect(count(other)).toHaveAttribute('aria-valuemax', '3');
    await expect(other.getByText('1 pendiente', { exact: true })).toBeVisible();
  });

  test('the attendee list can match a QR without printing it or checking in on Enter', async ({
    page,
  }) => {
    await page.goto(gate + '/attendees');
    const list = page.locator('.matches');
    await expect(list).toContainText('ticket-1001');
    await expect(list).not.toContainText('BLX-CMF');
    const search = page.getByRole('searchbox');
    await search.fill(code);
    await expect(list.locator('button')).toHaveCount(1);
    await search.press('Enter');
    await expect(result(page)).toHaveText('Falta confirmar');
    await expect(confirm(page)).toBeEnabled();
    await page.getByRole('button', { name: 'Volver a buscar' }).click();
    await expect(search).toBeFocused();
    await expect(confirm(page)).toHaveCount(0);
    await page.goto(gate + '/stats');
    await expect(count(page)).toHaveAttribute('aria-valuenow', '1');
  });

  test('when camera access is denied a manual retry is still available', async ({ page }) => {
    await page.addInitScript(() =>
      Object.defineProperty(navigator, 'mediaDevices', {
        configurable: true,
        value: {
          getUserMedia: async () => {
            throw new DOMException('Denied', 'NotAllowedError');
          },
        },
      }),
    );
    await page.goto(scanner);
    await page.getByRole('button', { name: 'Abrir cámara' }).click();
    await expect(page.locator('app-qr-reader [role="alert"]')).toContainText('manualmente');
    const input = page.locator('#code');
    await input.fill('BLX-INVALID');
    await input.press('Enter');
    await expect(result(page)).toHaveText('Inválido');
    await expect(confirm(page)).toHaveCount(0);
    await page.getByRole('button', { name: 'Ingresar otro código' }).click();
    await expect(input).toBeFocused();
    await expect(input).toHaveValue('');
    await expect(count(page)).toHaveAttribute('aria-valuenow', '1');
  });

  test('camera reads a QR, stops capture and waits for the operator', async ({ page }) => {
    test.skip(
      !(await page.evaluate(() => typeof HTMLCanvasElement.prototype.captureStream === 'function')),
      'This runtime cannot supply a camera stream from a canvas.',
    );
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
    await page.goto(scanner);
    await page.getByRole('button', { name: 'Abrir cámara' }).click();
    await expect(page.getByText('Centra el QR en el recuadro')).toBeVisible();
    const [frame, video, hint] = await Promise.all([
      page.locator('app-qr-reader .frame').boundingBox(),
      page.locator('app-qr-reader video').boundingBox(),
      page.locator('app-qr-reader [role=status]').boundingBox(),
    ]);
    expect(frame!.height).toBeGreaterThan(0);
    expect(frame!.width).toBeCloseTo(frame!.height, 0);
    expect(frame!.x).toBeGreaterThanOrEqual(video!.x);
    expect(frame!.y).toBeGreaterThanOrEqual(video!.y);
    expect(frame!.x + frame!.width).toBeLessThanOrEqual(video!.x + video!.width);
    expect(frame!.y + frame!.height).toBeLessThanOrEqual(
      Math.min(hint!.y, video!.y + video!.height),
    );
    await page.evaluate(() => document.dispatchEvent(new Event('show-test-qr')));
    await expect(result(page)).toHaveText('Falta confirmar');
    expect(await page.evaluate(() => Reflect.get(document, 'testCameraState'))).toBe('ended');
    await expect(count(page)).toHaveAttribute('aria-valuenow', '1');
    await expect(confirm(page)).toBeEnabled();
  });
});
