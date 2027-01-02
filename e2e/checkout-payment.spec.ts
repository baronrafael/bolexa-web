import { expect, test, type Page } from '@playwright/test';

const url = '/checkout/event-final-temporada?tt-final-general=1';

async function startPayment(page: Page) {
  await page.goto(url);
  const action = page.locator('app-checkout-actions button');
  await expect(action).toHaveAccessibleName(/Continuar al pago.*21,60/);
  await action.click();
  const methods = page.getByRole('group', { name: 'Método de pago' });
  await expect(methods).toBeFocused();
  await page.evaluate(() => document.fonts.ready);
  return { action, methods, ref: methods.getByRole('textbox', { name: 'Referencia de pago' }) };
}

test('each of the six methods updates the payment summary without changing the fare', async ({
  page,
  hasTouch,
}) => {
  const { action, methods, ref } = await startPayment(page);
  const costs = page.locator('#order-costs');
  const open = page.getByRole('button', { name: /Total con servicio/ });
  const cases = [
    ['Pago móvil', 'pago móvil', true],
    ['Zelle', 'Zelle', true],
    ['Binance/USDT', 'transacción', true],
    ['Transferencia bancaria', 'bancaria', true],
    ['Pago manual', 'sin referencia', false],
    ['Tarjeta', 'tarjeta es simulada', false],
  ] as const;
  for (const [name, description, needsReference] of cases) {
    const option = methods.getByRole('radio', { name, exact: true });
    if (hasTouch) await methods.getByText(name, { exact: true }).tap();
    else await option.check();
    await expect(option).toBeChecked();
    await expect(methods.getByRole('radio', { checked: true })).toHaveCount(1);
    await expect(page.locator('#payment-help')).toContainText(description);
    if (hasTouch) await open.click();
    await expect(costs.getByText(name, { exact: true })).toBeVisible();
    await expect(costs).toContainText('USD 1,60');
    if (hasTouch) await open.click();
    if (needsReference) {
      await expect(ref).toHaveValue('');
      await expect(action).toHaveAccessibleName(/Ingresar referencia.*21,60/);
      await methods.getByRole('button', { name: 'Usar referencia de prueba' }).click();
      await expect(ref).toHaveValue(/^DEMO-[A-F0-9]{8}$/);
    } else {
      await expect(ref).toHaveCount(0);
      await expect(methods.getByRole('button')).toHaveCount(0);
    }
    await expect(action).toHaveAccessibleName(/Simular pago aprobado.*21,60/);
  }
  await expect(page).toHaveURL(/checkout\/event-final-temporada\?tt-final-general=1/);
});

test('keyboard entry, clearing a demo reference and switching methods never submit an order', async ({
  page,
}) => {
  const { action, methods, ref } = await startPayment(page);
  const original = await page.evaluate(() => localStorage.getItem('bolexa.mock-db.v1'));
  await methods.getByRole('radio', { name: 'Pago móvil' }).press('ArrowRight');
  await expect(methods.getByRole('radio', { name: 'Zelle' })).toBeFocused();
  await ref.fill('   ');
  const example = methods.getByRole('button', { name: 'Usar referencia de prueba' });
  await example.press('Enter');
  await expect(ref).toHaveValue(/^DEMO-[A-F0-9]{8}$/);
  await methods.getByRole('button', { name: 'Borrar referencia' }).press('Space');
  await expect(ref).toBeFocused();
  await expect(ref).toHaveValue('');
  await expect(action).toHaveAccessibleName(/Ingresar referencia.*21,60/);
  await ref.fill('DEMO-8A32CF09');
  await expect(ref).toHaveAccessibleDescription(/ficticio de Zelle/);
  await methods.getByRole('radio', { name: 'Tarjeta' }).check();
  await methods.getByRole('radio', { name: 'Pago móvil' }).check();
  await expect(ref).toHaveValue('');
  expect(await page.evaluate(() => localStorage.getItem('bolexa.mock-db.v1'))).toBe(original);
});

test('the reference and the final amount are reachable alongside the payment controls', async ({
  page,
  hasTouch,
}) => {
  await page.setViewportSize(hasTouch ? { width: 390, height: 844 } : { width: 1440, height: 900 });
  const { action, ref, methods } = await startPayment(page);
  const cover = page.locator('.booking h2');
  const domain = page.locator('#checkout-domain');
  await expect(methods.getByRole('radio')).toHaveCount(6);
  await expect(ref).toBeInViewport({ ratio: 1 });
  await expect(domain).toBeInViewport({ ratio: 1 });
  await expect(action).toBeInViewport({ ratio: 1 });
  if (hasTouch) {
    const box = (await ref.boundingBox())!;
    expect(box.y + box.height).toBeLessThan((await domain.boundingBox())!.y);
  } else {
    await expect(cover).toBeInViewport({ ratio: 1 });
    expect((await ref.boundingBox())!.x).toBeLessThan((await cover.boundingBox())!.x);
    await expect(page.locator('app-order-summary .grand-total')).toBeInViewport({ ratio: 1 });
  }
  const tips = page.getByRole('complementary', { name: 'Cómo evitar estafas' });
  await expect(tips).toContainText('La demo nunca pide dinero');
  await tips.locator('summary').press('Enter');
  await expect(tips.getByRole('list')).toBeVisible();
  await expect(tips.getByRole('link', { name: 'Denunciar una página sospechosa' })).toHaveAttribute(
    'href',
    '/security/report',
  );
  await expect(action).toBeInViewport({ ratio: 1 });
});

test('generating and clearing the example keep the field in place on small screens', async ({
  page,
}) => {
  for (const width of [320, 360, 390]) {
    await page.setViewportSize({ width, height: 740 });
    const { ref, methods } = await startPayment(page);
    const verticalPosition = () =>
      ref.evaluate((input) => input.getBoundingClientRect().top + window.scrollY);
    const initial = await verticalPosition();
    await methods.getByRole('button', { name: 'Usar referencia de prueba' }).click();
    await expect(ref).toHaveValue(/^DEMO-[A-F0-9]{8}$/);
    expect(await verticalPosition(), String(width)).toBeCloseTo(initial, 0);
    await methods.getByRole('button', { name: 'Borrar referencia' }).click();
    await expect(ref).toBeFocused();
    await expect(ref).toHaveValue('');
    expect(await verticalPosition(), String(width)).toBeCloseTo(initial, 0);
  }
});
