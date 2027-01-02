import { expect, test, type Page } from '@playwright/test';
import { chooseAccount, openDemo } from '../scripts/demo-account.mjs';
import { enterSale } from '../scripts/enter-sale.mjs';

const account = (page: Page) => page.getByRole('button', { name: /^Mi cuenta ·/ });
const role = (page: Page, name: RegExp) => page.getByRole('button', { name });
const picker = (page: Page) => page.locator('app-demo-entry');
const wallet = '/my-tickets';
const scan = '/scan/events';
const dashboard = '/organizer/dashboard';
const checkout = '/checkout/event-final-temporada?tt-final-general=1';

test('selector and dialogs keep contrast, keyboard focus and the current buyer step', async ({
  page,
}) => {
  await page.addInitScript({ path: 'node_modules/axe-core/axe.min.js' });
  await page.goto('/');
  const accessible = async () => {
    const issues = await page.evaluate(async () => {
      // Check contrast after the dialog has finished fading in.
      await Promise.all(
        document.getAnimations().map((animation) => animation.finished.catch(() => {})),
      );
      const { violations } = await (
        window as unknown as Window & { axe: typeof import('axe-core') }
      ).axe.run({
        runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] },
      });
      return violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
    });
    expect(issues).toEqual([]);
  };
  await expect(page.locator('#choices')).toBeVisible();
  await accessible();
  await role(page, /Comprador/).press('Enter');
  await accessible();
  for (const label of [/Guía de la demo/, /Reiniciar demo/]) {
    const open = role(page, label);
    await open.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await accessible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeHidden();
    await expect(page.locator('#buyers')).toBeVisible();
    await expect(open).toBeFocused();
  }
});

test('root refresh asks for a role, Inicio and deep links preserve the selected account', async ({
  page,
}) => {
  await page.goto('/');
  await expect(page.locator('#choices button')).toHaveCount(3);
  await role(page, /Comprador/).press('Enter');
  await expect(page.getByRole('heading', { name: /Qué quieres probar/ })).toBeFocused();
  await expect(page.locator('#buyers button').first()).toContainText('Mi primera compra');
  await expect(page.locator('#buyers button').last()).toContainText('2 entradas');
  await page.keyboard.press('Escape');
  await expect(page.locator('#choices')).toBeVisible();
  await chooseAccount(page, /Lucía/);
  await expect(page.locator('.spotlight h1')).toBeVisible();
  await page.goto(wallet);
  await page.reload();
  await expect(account(page)).toHaveAccessibleName(/Lucía/);
  await expect(page.locator('a[href*="ticket-1001"]')).toHaveCount(0);
  await page.locator('.shell-header .brand-link').click();
  await expect(page.locator('.spotlight h1')).toBeVisible();
  await expect(picker(page)).toHaveCount(0);
  await page.reload();
  await expect(picker(page)).toBeVisible();
  await chooseAccount(page, /Andrea/);
  await expect(page).toHaveURL(/\/my-tickets$/);
  await account(page).click();
  await page.getByRole('link', { name: 'Cambiar de comprador' }).click();
  await expect(page.locator('#buyers')).toBeVisible();
  await chooseAccount(page, /Lucía/);
  await page.goBack();
  await expect(account(page)).toHaveAccessibleName(/Lucía/);
  await expect(page.locator('a[href*="ticket-1001"]')).toHaveCount(0);
});

for (const [who, allowed] of [
  [/Andrea/, wallet],
  [/Producciones Avila/, dashboard],
  [/Carlos Entrada/, scan],
  [/visitante/, '/'],
] as const) {
  test('only the selected role can open private areas · ' + who.source, async ({ page }) => {
    await page.goto('/');
    if (allowed === '/') await role(page, /Explorar como visitante/).click();
    else await chooseAccount(page, who);
    await expect(page).toHaveURL((url) => url.pathname === allowed);
    await expect(page.locator('.shell-header')).toBeVisible();
    for (const [route, owner] of [
      [dashboard, dashboard],
      [scan, scan],
      [wallet, wallet],
      ['/profile/edit', wallet],
      [checkout, wallet],
      ['/security', wallet],
    ]) {
      await page.goto(route);
      if (owner === allowed) {
        await expect(page.locator('main h1').first()).toBeVisible();
        await expect(page).toHaveURL((url) => url.pathname === route.split('?')[0]);
      } else {
        await expect(page).toHaveURL(/\/access-denied/);
        await expect(
          page.locator('app-checkout-page,app-scanner-page,app-dashboard,app-my-tickets'),
        ).toHaveCount(0);
      }
    }
    await page.goto('/events/noches-de-stand-up');
    const buyer = allowed === wallet;
    await expect(page.locator(buyer ? 'app-seat-plan' : 'app-event-detail')).toBeVisible();
    if (!buyer) await expect(page.locator('app-seat-selection')).toHaveCount(0);
    await page.goto('/events/final-de-temporada');
    await expect(page.locator('app-event-detail')).toBeVisible();
    if (allowed === '/') await expect(role(page, /Iniciar sesión/).first()).toBeVisible();
    else await expect(account(page)).toHaveAccessibleName(who);
  });
}

test('tabs share an invitation without sharing the active role or switching the sender', async ({
  page,
  context,
}) => {
  const staff = await context.newPage();
  const recipient = await context.newPage();
  await page.goto('/');
  await chooseAccount(page, /Andrea/);
  await staff.goto('/');
  await chooseAccount(staff, /Producciones Avila/);
  await recipient.goto('/');
  await role(recipient, /Comprador/).click();
  await page.goto('/my-tickets/ticket-1001');
  await role(page, /Transferir entrada/).click();
  await page.getByRole('radio', { name: /Lucía/ }).check();
  await role(page, /Crear invitación/).click();
  await expect(role(recipient, /Lucía/)).toContainText('Aceptar una entrada');
  await role(recipient, /Lucía/).click();
  await role(recipient, /Aceptar entrada/).click();
  await expect(recipient.getByRole('link', { name: /Ver mi entrada/ })).toBeVisible();
  await page.reload();
  await staff.reload();
  await expect(account(staff)).toHaveAccessibleName(/Producciones Avila/);
  await expect(staff).toHaveURL(/\/organizer\/dashboard$/);
  await expect(account(page)).toHaveAccessibleName(/Andrea/);
  await expect(page.getByAltText('Código QR de tu entrada')).toHaveCount(0);
  await openDemo(recipient);
  await role(recipient, /Comprador/).click();
  for (const person of [/Lucía/, /Andrea/])
    await expect(role(recipient, person)).toContainText('Una entrada');
  await role(recipient, /Reiniciar demo/).click();
  await expect(recipient.getByRole('dialog')).toContainText('otras pestañas');
  await role(recipient, /Cancelar/).click();
  await expect(role(recipient, /Lucía/)).toContainText('Una entrada');
});

test('cancelled changes keep the draft and identity, browser Back cannot revive another role', async ({
  page,
}) => {
  await page.goto('/profile/edit');
  const field = page.locator('[name="buyer-name"]');
  await field.fill('Borrador');
  await account(page).click();
  page.once('dialog', (d) => d.dismiss());
  await page.getByRole('link', { name: 'Cambiar de rol' }).click();
  await expect(field).toHaveValue('Borrador');
  await expect(account(page)).toHaveAccessibleName(/Andrea/);
  page.once('dialog', (d) => d.accept());
  await chooseAccount(page, /Carlos Entrada/);
  await page.goBack();
  await expect(page).toHaveURL(/access-denied/);
  await expect(account(page)).toHaveAccessibleName(/Carlos Entrada/);
  await expect(field).toHaveCount(0);
});

for (const queued of [true, false])
  test(
    'leaving a purchase requires confirmation after editing · queue ' + queued,
    async ({ page }) => {
      await page.goto(queued ? '/checkout/event-caracas-music-fest?tt-cmf-general=1' : checkout);
      if (queued) await enterSale(page);
      const reference = page.getByRole('textbox', { name: 'Referencia de pago' });
      await reference.fill('PM-410263');
      const leave = page.locator('.shell-header .brand-link');
      const prompt = page.waitForEvent('dialog').then(async (d) => {
        const message = d.message();
        await d.dismiss();
        return message;
      });
      await leave.click();
      expect(await prompt).toContain('Salir de la compra');
      await expect(reference).toHaveValue('PM-410263');
      page.once('dialog', (d) => d.accept());
      await leave.click();
      await expect(page.locator('.spotlight h1')).toBeVisible();
    },
  );
