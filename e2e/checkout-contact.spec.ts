import { expect, test, type Page } from '@playwright/test';

const checkout = '/checkout/event-final-temporada?tt-final-general=1';

async function openCheckout(page: Page) {
  await page.goto(checkout);
  await expect(page.getByRole('textbox', { name: 'Correo electrónico' })).toHaveValue(
    'andrea.perez@example.com',
  );
  await page.evaluate(() => document.fonts.ready);
}

test('the artwork ends before the schedule and the payment action clears all three contact fields', async ({
  page,
  hasTouch,
}) => {
  await page.setViewportSize(hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 });
  await openCheckout(page);
  const pass = page.locator('.booking');
  const photo = pass.locator('img');
  await expect(photo).toBeVisible();
  await expect(pass.locator('time')).toContainText('2027');
  await expect(pass.locator('.venue')).toContainText('Domo Bolivariano');
  const cover = (await photo.boundingBox())!;
  expect(cover.y + cover.height).toBeLessThanOrEqual((await pass.locator('time').boundingBox())!.y);
  const fields = page.locator('app-buyer-contact-fields input');
  await expect(fields).toHaveCount(3);
  const last = (await fields.last().boundingBox())!;
  const bar = (await page.locator('.payment-bar').boundingBox())!;
  expect(last.y + last.height).toBeLessThanOrEqual(bar.y);
  await expect(page.locator('app-checkout-actions button')).toBeInViewport({ ratio: 1 });
  await expect(page.locator('#checkout-domain')).toContainText('bolexa.netlify.app');
  const costs = page.locator('#order-costs');
  if (hasTouch) {
    const toggle = page.getByRole('button', { name: /Total con servicio/ });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(costs).toBeHidden();
    await toggle.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(costs).toBeVisible();
    await toggle.press('Escape');
    await expect(costs).toBeHidden();
    await expect(toggle).toBeFocused();
    await toggle.press('Space');
  } else {
    expect(last.x + last.width).toBeLessThan(cover.x);
    await expect(page.locator('app-checkout-progress [aria-current]')).toContainText(
      'Datos y pago',
    );
  }
  await expect(costs).toBeVisible();
  await expect(costs).toContainText('USD 20,00');
  await expect(costs).toContainText('USD 1,60');
});

test('editing the quantity keeps the contact draft and reference without paying or losing focus', async ({
  page,
}) => {
  await openCheckout(page);
  const email = page.getByRole('textbox', { name: 'Correo electrónico' });
  const ref = page.getByRole('textbox', { name: 'Referencia de pago' });
  const edit = page.locator('.booking summary');
  const action = page.locator('app-checkout-actions button');
  await email.fill('correo-incompleto');
  await ref.fill('PM-741258');
  await edit.press('Enter');
  const add = page.getByRole('button', { name: 'Agregar entrada General' });
  await add.press('Enter');
  await add.press('Enter');
  await expect(page).toHaveURL(/tt-final-general=3/);
  await expect(action).toHaveAccessibleName(/Listo.*64,80/);
  await action.click();
  await expect(edit).toBeFocused();
  await expect(edit).toContainText('3 × General');
  await expect(add).toBeHidden();
  await expect(email).toHaveValue('correo-incompleto');
  await expect(ref).toHaveValue('PM-741258');
  await action.click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute('aria-invalid', 'true');
  await expect(email).toBeInViewport({ ratio: 1 });
  await email.fill('andrea.compra@example.com');
  await edit.click();
  await add.press('Escape');
  await expect(edit).toBeFocused();
  await expect(action).toHaveAccessibleName(/Simular pago aprobado.*64,80/);
  await expect(email).toHaveValue('andrea.compra@example.com');
  await expect(ref).toHaveValue('PM-741258');
  await page.reload();
  await expect(edit).toContainText('3 × General');
  await expect(email).toHaveValue('andrea.perez@example.com');
});

test('a narrow or magnified checkout keeps the editor, totals and payment action reachable', async ({
  page,
  hasTouch,
}) => {
  await openCheckout(page);
  const edit = page.locator('.booking summary');
  await edit.click();
  const add = page.getByRole('button', { name: 'Agregar entrada General' });
  await expect(add).toBeVisible();
  const widths = hasTouch ? [320, 360, 768, 390] : [1024, 1280, 1440];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 768 });
    if (width === 390 || width === 1440)
      await page.addStyleTag({ content: 'html {font-size:200%!important}' });
    await expect(add).toBeVisible();
    const covered = await page.locator('app-buyer-contact-fields input').evaluateAll((fields) =>
      fields
        .filter((input) => {
          const icon = input.parentElement?.querySelector('svg');
          if (!icon) return false;
          const start =
            input.getBoundingClientRect().left + parseFloat(getComputedStyle(input).paddingLeft);
          return icon.getBoundingClientRect().right > start;
        })
        .map((field) => field.getAttribute('name')),
    );
    expect(covered, String(width)).toEqual([]);
    if (width === 1024 || width === 1280) {
      await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
      await add.click();
      await expect(page.getByRole('button', { name: /Listo.*43,20/ })).toBeInViewport({ ratio: 1 });
      await page.getByRole('button', { name: 'Quitar entrada General' }).click();
      await expect(page.getByRole('button', { name: /Listo.*21,60/ })).toBeInViewport({ ratio: 1 });
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      String(width),
    ).toBeLessThanOrEqual(1);
  }
  await add.click();
  await page.getByRole('button', { name: /Listo.*43,20/ }).click();
  await expect(edit).toBeFocused();
  await expect(edit).toContainText('2 × General');
});
