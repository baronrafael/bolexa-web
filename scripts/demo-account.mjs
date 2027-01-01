export async function openDemo(page) {
  await page.locator('app-demo-entry, .shell-header').first().waitFor();
  if (await page.locator('app-demo-entry').isVisible()) return;
  const account = page.getByRole('button', { name: /^Mi cuenta ·/ });
  if (await account.isVisible()) await account.click();
  else if (await page.locator('.shell-header summary').isVisible())
    await page.locator('.shell-header summary').click();
  await page
    .locator('.shell-header')
    .getByRole('link', { name: 'Cambiar de rol', exact: true })
    .click();
  await page.locator('app-demo-entry').waitFor();
}
export async function chooseAccount(page, name) {
  await openDemo(page);
  const staff = name.test('Producciones Avila')
    ? 'Organizador'
    : name.test('Carlos Entrada')
      ? 'Personal de acceso'
      : '';
  if (!(await page.locator('#buyers').isVisible()))
    await page
      .locator('button.pick')
      .filter({ hasText: staff || 'Comprador' })
      .click();
  if (!staff) await page.locator('#buyers button.pick').filter({ hasText: name }).click();
  await page.locator('app-demo-entry').waitFor({ state: 'hidden' });
  await page.getByRole('button', { name: /^Mi cuenta ·/ }).waitFor();
}
export async function enterHome(page) {
  await chooseAccount(page, /Andrea/);
  await page.locator('.shell-header .brand-link').first().click();
  await page.locator('.spotlight h1').waitFor();
}
export async function openHome(page) {
  await page.goto('/', { waitUntil: 'commit' });
  await enterHome(page);
}
