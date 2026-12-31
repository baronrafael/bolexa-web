// Use the buyer's controls, advancing only the demo clock. Never seed an admission.
/** @param {import('@playwright/test').Page} page */
export async function waitForTurn(page) {
  await page.getByRole('button', { name: 'Unirme a la fila' }).click();
  await page.locator('[data-phase=lobby]').waitFor();
  await page.clock.setFixedTime(new Date(await page.evaluate(() => Date.now() + 35000)));
  const accept = page.getByRole('button', { name: 'Entrar a la venta' });
  await accept.waitFor();
  return accept;
}
/** @param {import('@playwright/test').Page} page */
export async function enterSale(page) {
  const accept = await waitForTurn(page);
  await accept.click();
  await page.locator('.turn').waitFor();
}
