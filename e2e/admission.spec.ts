import { chooseAccount, openHome } from '../scripts/demo-account.mjs';
import { enterSale } from '../scripts/enter-sale.mjs';
import { expect, test } from '@playwright/test';
import qrcode from 'qrcode-generator';

test('event day puts a usable QR first and keeps it clear of the mobile dock', async ({ page }) => {
  await page.route('https://images.unsplash.com/**', (route) => route.abort());
  await openHome(page);
  const start = await page
    .getByRole('region', { name: 'Eventos destacados' })
    .locator('app-ticket-date time')
    .getAttribute('datetime');
  await page.clock.setFixedTime(new Date(Date.parse(start!) - 300000));
  await page.locator('nav a[href="/my-tickets"]').click();
  const event = page.getByRole('article').filter({ hasText: 'Caracas Music Fest' });
  await expect(event).toContainText('Hoy');
  const open = event.getByRole('link', { name: /Ver QR/ }).first();
  await expect(open).toBeInViewport({ ratio: 1 });
  await open.click();
  const code = page.getByAltText('Código QR de tu entrada');
  await expect(code).toBeInViewport({ ratio: 1 });
  expect(
    await code.evaluate((image) => {
      const box = image.getBoundingClientRect();
      return document.elementFromPoint(box.x + box.width / 2, box.bottom - 3) === image;
    }),
  ).toBe(true);
  await page.getByRole('button', { name: 'Ampliar QR' }).click();
  await expect(page.getByRole('dialog', { name: 'Código de acceso' })).toBeVisible();
});

test('purchase, transfer, invalidate old QR and admit exactly once', async ({ page }) => {
  const button = (name: string | RegExp) => page.getByRole('button', { name });
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      page.url(),
    ).toBeLessThanOrEqual(1);
  const switchTo = async (name: RegExp) => {
    await chooseAccount(page, name);
  };
  const readTicket = async (expanded = false) => {
    await page.getByText('Ver código manual').click();
    const code = await page.locator('details p.select-all').innerText();
    if (expanded) await button('Ampliar QR').click();
    const image = page.getByAltText(expanded ? 'Código QR ampliado' : 'Código QR de tu entrada');
    await fits();
    const buffer = await image.screenshot({ animations: 'disabled' });
    if (expanded) await page.keyboard.press('Escape');
    return { code, buffer };
  };
  await page.goto('/events/caracas-music-fest');
  await enterSale(page);
  await button('Agregar entrada General').click();
  await fits();
  await page.getByRole('link', { name: 'Continuar' }).click();
  await button(/Usar referencia/).click();
  await fits();
  await button('Simular pago aprobado').click();
  const ticket = page.getByRole('link', { name: /Ver entrada QR/ });
  await expect(ticket).toHaveCount(1);
  await fits();
  await ticket.click();
  const original = await readTicket();
  await page.getByText('Transferir entrada', { exact: true }).click();
  await page.getByRole('radio', { name: /Lucía Rojas/ }).check();
  await button('Crear invitación').click();
  await expect(page.getByText('Invitación pendiente', { exact: true })).toBeVisible();
  await switchTo(/Lucía/);
  await button('Aceptar entrada').click();
  await page.getByRole('link', { name: /Ver mi entrada/ }).click();
  const transferred = await readTicket(true);
  expect(transferred.code).not.toBe(original.code);
  await expect(page.getByRole('link', { name: 'Ver orden' })).toHaveCount(0);
  await switchTo(/Carlos Entrada/);
  await page.waitForURL('**/scan/events');
  await page.goto('/scan/events/event-caracas-music-fest/scanner');
  const validate = async (code: string) => {
    await page.getByPlaceholder('Ej. BLX-CMF-001-A1').fill(code);
    await button('Validar código').click();
  };
  const scan = async (buffer: Buffer) =>
    page
      .getByLabel('Leer QR desde una imagen')
      .setInputFiles({ name: 'entrada.png', mimeType: 'image/png', buffer });
  const worker = page.waitForEvent('worker');
  await scan(original.buffer);
  await worker;
  await expect(
    page.getByText(/No encontramos una entrada con ese código QR/).first(),
  ).toBeVisible();
  await expect(button('Confirmar ingreso')).toHaveCount(0);
  await button('Ingresar otro código').click();
  await scan(transferred.buffer);
  await button('Confirmar ingreso').click();
  await expect(page.getByText('Ingreso registrado', { exact: true }).first()).toBeVisible();
  await fits();
  await page.reload();
  await validate(transferred.code);
  await expect(page.getByText(/Esta entrada ya se utilizó/).first()).toBeVisible();
  await expect(button('Confirmar ingreso')).toHaveCount(0);
});

test('image scans still work if the browser blocks workers', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('bolexa.current-user-id.v1', 'user-carlos-entrada');
    window.Worker = class {
      constructor() {
        throw new DOMException('Worker blocked', 'SecurityError');
      }
    } as unknown as typeof Worker;
  });
  await page.goto('/scan/events/event-caracas-music-fest/scanner');
  const qr = qrcode(0, 'M');
  qr.addData('BLX-CMF-GEN-1001');
  qr.make();
  await page.getByLabel('Leer QR desde una imagen').setInputFiles({
    name: 'entrada.gif',
    mimeType: 'image/gif',
    buffer: Buffer.from(qr.createDataURL(8, 32).split(',')[1], 'base64'),
  });
  await expect(page.getByRole('button', { name: 'Confirmar ingreso' })).toBeVisible();
});

test('invalid email blocks payment and orders under review issue no QR', async ({ page }) => {
  await page.goto('/checkout/event-caracas-music-fest?tt-cmf-general=1');
  await enterSale(page);
  const email = page.locator('input[name="buyer-email"]');
  await email.fill('incorrecto');
  await page.getByRole('button', { name: /Usar referencia/ }).click();
  await page.getByRole('button', { name: 'Completar mis datos' }).click();
  await expect(page.getByText('Ingresa un correo válido.')).toBeVisible();
  await email.fill('andrea.perez@example.com');
  await page.getByRole('button', { name: /Enviar a revisión/ }).click();
  await page.waitForURL('**/confirmation/*');
  await expect(page.getByRole('heading', { name: 'Pago en revisión' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Pago en revisión' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Ver entrada QR/ })).toHaveCount(0);
});
