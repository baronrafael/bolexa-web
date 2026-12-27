import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { vi } from 'vitest';
import { MockAuth } from '../../core/auth/mock-auth';
import { TicketDetail } from './ticket-detail/ticket-detail';
import { MyTickets } from './my-tickets/my-tickets';
import { Confirmation } from './confirmation/confirmation';

it('accepts an invitation from the wallet without exposing the purchase to the guest', async () => {
  localStorage.clear();
  TestBed.configureTestingModule({
    // The invitation flow does not need the viewport-triggered cover in jsdom.
    deferBlockBehavior: DeferBlockBehavior.Manual,
    providers: [
      provideRouter([
        { path: 'my-tickets/:ticketId', component: TicketDetail },
        { path: 'my-tickets', component: MyTickets },
        { path: 'checkout/:eventId/confirmation/:orderId', component: Confirmation },
      ]),
    ],
  });
  const auth = TestBed.inject(MockAuth);
  const detail = '/my-tickets/ticket-1001',
    receipt = '/checkout/event-caracas-music-fest/confirmation/order-1001';
  const harness = await RouterTestingHarness.create(detail);
  const page = () => harness.routeNativeElement!;
  const see = (text: string) =>
    vi.waitFor(
      () => {
        harness.detectChanges();
        expect(page().textContent).toContain(text);
      },
      { timeout: 3000 },
    );
  const click = (text: string) =>
    Array.from(page().querySelectorAll('button'))
      .find((b) => b.textContent!.includes(text))!
      .click();
  await see('Transferir entrada');
  const dialog = page().querySelector('dialog[aria-labelledby="invite-title"]')!;
  Object.assign(dialog, { showModal: vi.fn(), close: vi.fn() });
  click('Transferir entrada');
  page().querySelector<HTMLInputElement>('input[value="user-lucia"]')!.click();
  harness.detectChanges();
  click('Crear invitación');
  await see('Invitación pendiente');
  auth.switchUser('user-lucia');
  await harness.navigateByUrl('/my-tickets');
  await see('Aceptar entrada');
  click('Aceptar entrada');
  await see('Ver mi entrada');
  await harness.navigateByUrl(detail);
  await see('Datos de la entrada');
  expect(page().textContent).toContain('Cómo llegar');
  expect(page().textContent).not.toContain('Ver orden');
  await harness.navigateByUrl(receipt);
  await vi.waitFor(
    () => {
      harness.detectChanges();
      expect(page().querySelector('app-empty-state')).toBeTruthy();
    },
    { timeout: 3000 },
  );
  auth.switchUser('user-andrea');
  await see('Entrada transferida');
  expect(page().querySelector('a[href="/my-tickets/ticket-1001"]')).toBeNull();
});
