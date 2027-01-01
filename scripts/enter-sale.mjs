// Join through the buyer's controls. Benchmarks can wait for the actual demo turn.
/** @param {import('@playwright/test').Page} page */
export async function waitForTurn(page, { realTime = false } = {}) {
  await page.getByRole('button', { name: 'Unirme a la fila' }).click();
  await page.locator('[data-phase=lobby]').waitFor();
  if (!realTime)
    await page.clock.setFixedTime(new Date(await page.evaluate(() => Date.now() + 35000)));
  const accept = page.getByRole('button', { name: 'Entrar a la venta' });
  await accept.waitFor(realTime ? { timeout: 60000 } : undefined);
  return accept;
}
/** @param {import('@playwright/test').Page} page */
export async function enterSale(page) {
  const accept = await waitForTurn(page);
  await accept.click();
  await page.locator('.turn').waitFor();
}
