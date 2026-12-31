import { expect, test } from '@playwright/test';

for (const timezoneId of ['America/Caracas', 'Europe/Madrid', 'Asia/Tokyo']) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId, contextOptions: { reducedMotion: 'reduce' } });

    test('retains the reference, quantity and venue time while rotating during payment', async ({
      page,
    }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await page.goto('/checkout/event-final-temporada?tt-final-general=2');
      const reference = page.getByRole('textbox', { name: 'Referencia de pago' });
      const approve = page.getByRole('button', { name: /Simular pago aprobado/ });
      await reference.fill('PM-8193952');

      const schedule = page.locator('.booking app-event-summary time');
      const expected = await schedule.evaluate((time) => {
        const date = new Date(time.getAttribute('datetime')!);
        const format = (options: Intl.DateTimeFormatOptions) =>
          new Intl.DateTimeFormat('es-VE', {
            timeZone: 'America/Caracas',
            ...options,
          }).format(date);
        return format({ dateStyle: 'medium' }) + ' · ' + format({ timeStyle: 'short' });
      });
      for (const [width, height] of [
        [360, 780],
        [780, 360],
        [568, 320],
        [320, 568],
        [844, 390],
        [390, 844],
      ]) {
        await test.step(`Resize to ${width} × ${height}`, async () => {
          await page.setViewportSize({ width, height });
          await page.evaluate(() => document.fonts.ready);
          await expect(schedule).toHaveText(expected);
          await expect(reference).toHaveValue('PM-8193952');
          await expect(page.locator('app-order-summary')).toContainText('2 × General');
          await expect(approve).toBeEnabled();
          await expect
            .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
            .toBeLessThanOrEqual(1);
        });
      }
      await approve.click();
      await expect(page.getByRole('heading', { name: 'Tus entradas están listas' })).toBeVisible();
      const links = page.getByRole('link', { name: /Ver entrada QR/ });
      await expect(links).toHaveCount(2);
      await page.reload();
      await expect(links).toHaveCount(2);
      expect(errors).toEqual([]);
    });
  });
}
