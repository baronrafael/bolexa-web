# Bolexa Web

Bolexa Web is the Angular MVP for a dark-mode-first ticketing platform focused on Venezuela. It includes consumer ticket purchase, organizer event management, and scanner/check-in demo flows backed by a persisted mock database.

## Stack

- Angular `21.2.x`
- Tailwind CSS plus daisyUI custom `bolexa` theme
- Vitest through Angular CLI
- Mock repositories backed by `localStorage`

## Commands

```bash
npm start
npm run build
npm test
npm run format
npm run format:check
```

## Browser tests

Run `npx playwright install chromium` once, then `npm run test:e2e`. To use an existing Google Chrome installation instead, set `BROWSER_CHANNEL=chrome` in the environment. Playwright starts the local Angular app on port 4317 and runs each scenario in an isolated browser context.

- Mobile (360 × 740) and tablet (768 × 1024) emulate touch devices. Desktop runs at 1440 × 900.
- The purchase flow transfers a new ticket between demo accounts, scans screenshots of both QR codes through the image reader, confirms one admission and retries the manual code after a reload.
- Stress scenarios race two tabs for the last ticket, advance the reservation clock, renew a seat and retry a declined payment. Web Locks coordinate checkout, manual approval and admission within the same browser when supported.
- The payment review flow checks email validation and verifies that a pending order has no ticket link after a reload.
- The selection walkthrough edits a basket, reloads checkout and returns to the event with the same quantities, fees and catalog filter.
- The editor walkthrough creates two ticket types, changes their order and checks the prices in the preview, confirmation dialog and published demo listing.

These tests use local demo data and simulated payments. They do not cover a physical camera or synchronization between separate devices.

## Frontend responsibilities

- [Ticket selection](src/app/features/consumer/ticket-selection.ts) holds quantities and numbered seats for one page. Both event detail and checkout derive the picker, order lines and URL from that state. Each page handles its own navigation. [Seat holds](src/app/features/consumer/seat-hold.ts) retain the original expiry across navigation.
- [Pricing](src/app/data-access/pricing/checkout-pricing.ts) calculates the live total. The [order summary](src/app/shared/ui/order-summary/order-summary.ts) displays supplied totals. Confirmation uses the amounts saved with the order.
- [Buyer contact fields](src/app/features/consumer/buyer-contact-fields/buyer-contact-fields.ts) send edits to profile or checkout. The parent owns validation and saving. The same separation keeps account data and persistence outside the shared favorite button.
- The [event form](src/app/features/organizer/event-form/event-form.ts) owns the draft, validation and publication. Its child components present ticket types, zone order, preview and prices. Preview and publication review share the same price list.

## Demo Roles

Use the role switcher in the header.

- Consumers include `Andrea Perez` and `Lucía Rojas`
- Organizer: `Producciones Avila`
- Scanner: `Carlos Entrada`

Organizer and scanner routes are protected by demo role guards. Switch roles before opening those sections.

## Key Routes

- `/` marketplace home
- `/events` event list
- `/events/caracas-music-fest` event detail
- `/checkout/event-caracas-music-fest` checkout
- `/my-tickets` consumer tickets, invitations, calendar downloads and directions
- `/notifications` buyer notifications and unread filter
- `/organizer/dashboard` organizer dashboard
- `/organizer/events` organizer events
- `/scan/events` scanner event selector
- `/scan/events/event-caracas-music-fest/scanner?qr=BLX-CMF-GEN-1001` scanner with sample QR

## Demo Happy Path

Use the `Demo` dropdown in the app header to keep the walkthrough deterministic.

1. Click `Reset demo data` to restore seeded data and switch back to the consumer user.
2. Open `Comprar ticket` and buy one General ticket for Caracas Music Fest.
3. Open `Mis tickets` to show the issued QR tickets.
4. Open `Scanner con QR` or copy `BLX-CMF-GEN-1001` from the demo dropdown.
5. Validate the QR, then mark entry to show duplicate-prevention behavior.
6. Open `Dashboard` to review organizer metrics.

## Buyer notifications

1. As Andrea, open the bell and mark all notifications as read.
2. Open an active ticket in Mis entradas and invite Lucía.
3. Switch to Lucía and open the bell. Follow Responder to accept the invitation in Mis entradas.
4. Switch back to Andrea. The bell shows the response. Only Andrea sees the original order.
5. As the organizer, change the start time for the same event and save. Each current holder receives one update, even if they hold several tickets.

The inbox shows the latest payment status per order, pending invitations, responses and event updates. Read state belongs to each demo profile in this browser. Resetting the demo clears these changes. No email or push notification is sent.

## Mock Data

The demo store is persisted in `localStorage` under `bolexa.mock-db.v1`. Use `Reset demo data` whenever a walkthrough needs a clean seed state.

Sample QR: `BLX-CMF-GEN-1001`.

## Documentation

- Frontend tickets: `../docs/frontend-tickets.md` (FE-001 through FE-086)
- Frontend improvements (rationale and IMP mapping): `../docs/frontend-improvements.md`
- BFF tickets: `../docs/bff-tickets.md`
- Design system notes: `../docs/opendesign-design-system.md`
