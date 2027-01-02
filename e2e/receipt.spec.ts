import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { PDFDocument } from 'pdf-lib';

const buy = async (page: Page, count = 1) => {
  await page.goto('/checkout/event-final-temporada?tt-final-general=' + count);
  await page.locator('app-checkout-actions button').click();
  await page.getByRole('textbox', { name: 'Referencia de pago' }).fill('DEMO-9A32CF0' + count);
  await page.getByRole('button', { name: /Simular pago aprobado/ }).click();
  await page.waitForURL('**/confirmation/*');
  await expect(
    page.getByRole('heading', {
      name: count === 1 ? 'Tu entrada está lista' : 'Tus entradas están listas',
    }),
  ).toBeVisible();
};
const download = (p: Page) => p.getByRole('button', { name: 'Descargar PDF' });
const qr = (p: Page) => p.getByRole('main').getByRole('link', { name: /Ver entrada QR/ });
const share = (p: Page) => p.getByRole('button', { name: 'Compartir evento' });
const eventUrl = 'https://bolexa.netlify.app/events/final-de-temporada/';

for (const count of [1, 2])
  test(
    'downloads the paid receipt on demand and opens the matching QR for ' + count,
    async ({ page }, testInfo) => {
      const workers: string[] = [];
      page.on('worker', (w) => workers.push(w.url()));
      await buy(page, count);
      const original = page.url();
      const id = original.split('/').at(-1);
      await expect(qr(page)).toHaveCount(count);
      // Check the full action, including occlusion by the mobile dock. The perforated
      // outer row is intentionally clipped by the rounded corners of the ticket.
      const action = qr(page).first().locator('.action');
      await expect(action).toBeVisible();
      await expect
        .poll(() =>
          action.evaluate((element) => {
            const rect = element.getBoundingClientRect();
            return (
              rect.left >= 0 &&
              rect.right <= innerWidth &&
              rect.top >= 0 &&
              rect.bottom <= innerHeight &&
              [rect.top + 2, rect.bottom - 2].every((y) =>
                element.contains(document.elementFromPoint(rect.left + rect.width / 2, y)),
              )
            );
          }),
        )
        .toBe(true);
      await expect(page.locator('app-order-summary')).toContainText(
        count === 1 ? '21,60' : '43,20',
      );
      await expect(page.getByRole('main')).not.toContainText('DEMO-9A32');
      expect(workers).toHaveLength(0);
      const pending = page.waitForEvent('download');
      await download(page).press('Enter');
      const file = await pending;
      expect(file.suggestedFilename()).toBe('Bolexa-' + id + '.pdf');
      const dest = testInfo.outputPath('recibo.pdf');
      await file.saveAs(dest);
      const pdf = await PDFDocument.load(await readFile(dest));
      expect(pdf.getTitle()).toBe('Recibo de compra · Bolexa');
      expect(pdf.getPageCount()).toBe(1);
      expect(workers).toHaveLength(1);
      await expect(page).toHaveURL(original);
      if (count === 2) await expect(qr(page).last()).toHaveAccessibleName(/2 de 2/);
      const target = await qr(page).last().getAttribute('href');
      await qr(page).last().click();
      await expect(page).toHaveURL(new URL(target!, original).href);
      await expect(page.getByAltText('Código QR de tu entrada')).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(original);
      await expect(qr(page)).toHaveCount(count);
    },
  );

test('shares only the event and respects cancelled native sharing', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => {
        document.body.dataset.shared = JSON.stringify(data);
        throw new DOMException('Cancelled', 'AbortError');
      },
    });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async () => {
          document.body.dataset.copied = 'unexpected';
        },
      },
    });
  });
  await buy(page);
  await share(page).click();
  await expect(page.locator('body')).toHaveAttribute(
    'data-shared',
    JSON.stringify({ title: 'Final de Temporada', url: eventUrl }),
  );
  expect(await page.locator('body').getAttribute('data-copied')).toBeNull();
  await expect(page.getByText('Enlace del evento copiado.')).toHaveCount(0);
});

test('copies the official event link without the private order when sharing is unavailable', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (url: string) => {
          document.body.dataset.link = url;
        },
      },
    });
  });
  await buy(page);
  await share(page).click();
  await expect(page.locator('body')).toHaveAttribute('data-link', eventUrl);
  await expect(
    page.getByRole('status').filter({ hasText: 'Enlace del evento copiado.' }),
  ).toBeVisible();
});

test('offers a public URL to copy when clipboard access is denied', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', { value: undefined });
  });
  await buy(page);
  await share(page).press('Enter');
  await expect(page.locator('app-receipt-share [role=status]')).toContainText(eventUrl);
  await expect(qr(page)).toBeVisible();
});

test('a failed PDF can be retried without reopening payment', async ({ page }) => {
  await page.addInitScript(() => {
    const Original = window.Worker;
    let first = true;
    window.Worker = class extends Original {
      constructor(url: URL | string, options?: WorkerOptions) {
        if (first) {
          first = false;
          throw new Error('unavailable');
        }
        super(url, options);
      }
    };
  });
  await buy(page);
  await download(page).click();
  await expect(page.getByRole('alert')).toContainText('No pudimos descargar el recibo');
  await expect(qr(page)).toHaveCount(1);
  const pending = page.waitForEvent('download');
  await download(page).click();
  expect(await (await pending).failure()).toBeNull();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('app-checkout-actions')).toHaveCount(0);
});
