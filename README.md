# Bolexa Web

Bolexa Web is the Angular MVP for a dark-mode-first ticketing platform focused on Venezuela. It includes consumer ticket purchase, organizer event management, and scanner/check-in demo flows backed by a persisted mock database.

[Seguimiento del rediseño por rol y vista](docs/recorrido-por-rol.md) · Comparativas, entregas verificadas y pendientes del frontend.

[MCP local de Bolexa](tools/bolexa-mcp/README.md) · [Propuesta para pagos automáticos y compra asistida](docs/pagos-y-mcp.md)

## Stack

- Angular `22.3.2` and TypeScript `6.0.3`. Use Node `24.18.0` as pinned in `.nvmrc`.
- Tailwind CSS plus daisyUI custom `bolexa` theme
- Vitest through Angular CLI
- Mock repositories with encrypted demo snapshots in the browser

## Trying the different views

Open or reload `/` to select a demo role. **Comprador** opens two scenarios, **Organizador** opens event management, **Personal de acceso** opens Scan and **Explorar como visitante** opens the public catalog. **Inicio** returns to the storefront without asking again. Open the initials in the header and choose **Cambiar de rol** or **Cambiar de comprador** to switch without clearing purchases. **Cerrar sesión** switches to visitor in that tab. **Iniciar sesión** from an event returns the selected buyer to that event.

Each tab keeps its selection in session storage. Reloading a deep link retains that selection. A direct link in a fresh demo tab uses the sample buyer Andrea. Tabs in the same browser profile share the saved purchases and check-ins. **Reiniciar demo** is available from the selector and requires confirmation because it clears that shared history. In Scan, **Guardado local** refers to storage on this device.

Run `npm run build:public` and `npm run test:public` for a separate read-only catalog preview under `dist/bolexa-public/browser`. It uses fixture events and disables demo identity selection, private routes and checkout. The ordinary build still runs the interactive demo. Real authentication, authorization and inventory control require the future BFF.

## Security and device data

Use fictitious data only. The demo shares one device store across its sample accounts. Changing the selected account changes the view. It does not isolate their data. Server authorization, inventory, payment confirmation, QR revocation and admission still require the [sale contract](docs/venta-segura.md).

On the first visit after an update, the browser migrates the previous cleartext snapshot. Web Crypto encrypts each save with AES-GCM and a fresh random IV. IndexedDB stores a non-exportable key and the latest snapshot identifier. Before writing, each tab checks for that version while holding the shared inventory lock. Without Web Locks, only operations within a single page are serialized. Local storage keeps the sealed snapshot. Session storage keeps the demo user ID for each tab. A script running in the same origin or another person using the same browser profile can still operate the demo. Open the account menu and choose **Cambiar de rol → Reiniciar demo → Confirmar reinicio** to erase saved changes. A snapshot also expires on the first visit after 30 days without writes. If the key is unavailable or the saved format cannot be read, the browser preserves the existing copy and the wallet withholds the initial sample passes. If durable storage is unavailable, keep the tab open for any new changes.

Order and attendee downloads omit contact details, order and ticket identifiers, payment references, admission codes and exact times. Cover URLs must use an approved Unsplash photo path. Bundled images remain local. Publishing to Netlify requires the complete output of `npm run build`. The postbuild step generates the security headers and inline script hashes from the trusted shell for that particular build. Keep HTML rewriting disabled after the build to preserve those hashes.

Run `npm run test:dependencies` with registry access. After building, run `npm run test:security`, `npm run test:ssr` and `npm run test:offline` against the generated local files. The security check uses a simulated camera. The browser tests for device retention and cross-tab resets live in [device-privacy.spec.ts](e2e/device-privacy.spec.ts).

## Production browser tests

Run `npx playwright install chromium firefox webkit` once, then `npm run build` and `npm run test:production`. This serves the compiled site with its generated headers on loopback. It runs Chromium at mobile, tablet and desktop sizes, touch WebKit at mobile size and desktop Firefox. Set `BROWSER_CHANNEL=chrome` to use installed Chrome for Chromium projects. Screen sizes and touch input are emulated. The suite does not require physical phones.

Use `npm run test:production -- tab-recovery` to repeat the delayed cross-tab tests or add `--project=webkit-mobile` for a single browser. Rebuild after changing app code. The tests use isolated demo data and do not target Netlify.

After building, run `npm run test:production -- intermittent-access payment-interruptions accessible-payment sale-queue` for connectivity, quota, payment, keyboard and queue recovery. The quota test fills only a throwaway local browser context. Run `npm run test:sessions -- --extended` to exercise the wallet and QR viewer for 120 cycles in mobile and desktop Chromium. This follows the same browser document and reports the JavaScript heap after garbage collection, DOM node counts and event listeners every five cycles. Compare samples on the same machine and browser version.

For touch navigation run `npm run test:devices`. This uses Playwright profiles for two Galaxy phones, a Pixel and three iPhones. It simulates screen size, touch and rotation. Testing with native screen readers and physical devices remains separate.

Run `npm run test:visual` for the eight buyer screens at mobile and desktop sizes. The Windows baselines in `visual-tests/baseline/win32` use installed Chrome (`BROWSER_CHANNEL=chrome`), the Caracas time zone, a fixed demo date and a local production build. The default comparison never updates the reference images. To refresh a view after reviewing the expected UI change, use `npm run test:visual -- --grep payment --update-snapshots=all` with that view's name, inspect both sizes and rerun without the update option. Other platforms have separate baseline folders.

## Commands

```bash
npm start
npm run build
npm run serve:ssr
npm run test:ssr
npm run test:offline
npm run test:dependencies
npm run test:security
npm run perf
npm test
npm run format
npm run format:check
```

## Public HTML, SEO and sales

The public preview is a standalone Angular component rendered by [the public renderer](server/public-page.ts). Run `npm run build` first.

- Netlify serves prerendered HTML for the home page, the catalog and each published, upcoming demo event. Publish only `dist/bolexa-web/browser`. Other URLs fall back to the neutral `app.html` shell through [the Netlify rewrite](public/_redirects). The static snapshot follows the sample dates at build time. Rebuild when the catalog changes.
- `npm run serve:ssr` serves the same public component per request on `http://127.0.0.1:4000`. This is a local Node adapter. A missing public event returns HTTP 404 with the neutral shell, so Angular can still open a local draft that was later published in the demo. URLs for checkout, the wallet, accounts, organizers and scanners use client rendering.
- Angular boots the interactive application once the first route is ready and replaces the read-only server preview. The preview uses a projection of public fields, ignores cookies and query strings, and never serializes the mock database. The browser still ships a fictitious data set. Keep real personal data and credentials out of it.
- The canonical domain comes from `appLabels.brand.demoDomain`. Only public routes receive canonical URLs, descriptions and sharing metadata. Every demo page uses `noindex` because the events and payment flows are fictional. The build generates `dist/bolexa-web/sitemap-preview.xml` outside the published directory. Before indexing, connect a verified public catalog, set the definitive origin, publish a sitemap of indexable pages, keep private pages excluded and arrange invalidation on publication, cancellation and date changes.
- `npm run test:ssr` checks the server template types, static output, HTTP responses, routing without JavaScript on mobile and desktop, and metadata during SPA navigation. It uses the same Playwright browser setting as the browser tests.

Read [the sale authorization contract](docs/venta-segura.md) before connecting a BFF or payment provider. Caracas Music Fest is the only demo event with a waiting room. Choose **Ver fila virtual** on the home page and **Unirme a la fila** on the event. The first buyer enters the simulated line after 10 seconds. Expect about 24 seconds in line, 2 minutes to claim a turn and 10 minutes to finish the purchase. The same gate applies to direct checkout links. The browser cannot enforce admission, inventory or payment authorization across devices.

## Offline tickets

Open a paid receipt with a valid ticket, **Mis entradas** (active passes), or a valid QR while online. Wait for **Acceso sin conexión listo**. Bookmark `/my-tickets` or the pass itself in that browser. Reopen either URL without a network connection to view a valid pass, enlarge it, switch tickets or reveal the manual code. The receipt itself, transfers and the rest of the site require connectivity.

The production build generates `wallet-sw.js` for HTTPS or localhost. It serves an account-neutral shell on failed wallet navigations and stores only the build's wallet dependencies, font and fallback illustration. It never snapshots the user's HTML, QR images or orders. The demo reads the selected account, ticket ownership and current local state from the existing browser storage. Clearing site data, switching profiles or browser eviction can remove access. Development builds and browsers without durable storage support the already open tab only. Keep that tab open if preparation fails.

This is a frontend preview. An offline device cannot learn about a transfer, refund or admission on a different device. A live system needs server-side ownership, revocation and admission checks.

Run `npm run build`, then `npm run test:offline` with the same browser settings as the tests below. It serves the static build locally, cuts the network at both the browser and test server, and verifies fresh navigation after closing the tab. It also tests recovery after cache eviction and the temporary fallback when storage or worker registration is blocked.

## Browser tests

Run `npx playwright install chromium` once, then `npm run test:e2e`. To use an existing Google Chrome installation instead, set `BROWSER_CHANNEL=chrome` in the environment. Playwright starts the local Angular app on port 4317 and runs each scenario in an isolated browser context.

- Mobile (360 × 740) and tablet (768 × 1024) emulate touch devices. Desktop runs at 1440 × 900.
- The purchase flow transfers a new ticket between demo accounts, scans screenshots of both QR codes through the image reader, confirms one admission and retries the manual code after a reload.
- The event-day walkthrough moves the browser clock to five minutes before the concert, opens a valid pass and checks that the navigation bar leaves the entire QR visible.
- Queue tests follow one turn across tabs, reloads, interruptions, lost connectivity, an expired invitation, inventory changes and a rejected payment. They accelerate the browser clock and use the buyer controls.
- Stress scenarios race two tabs for the last ticket, advance the reservation clock, renew a seat and retry a declined payment. Web Locks coordinate checkout, manual approval and admission within the same browser when supported.
- The payment review flow checks email validation and verifies that a pending order has no ticket link after a reload.
- The selection walkthrough edits a basket, reloads checkout and returns to the event with the same quantities, fees and catalog filter.
- The editor walkthrough creates two ticket types, changes their order and checks the prices in the preview, confirmation dialog and published demo listing.
- The [design system](design-system/bolexa/MASTER.md) tests check 200% text, keyboard navigation, focus on invalid fields and reduced motion. The scanner tests cover both the worker and the fallback when workers are blocked.
- The rendering tests check which posters load before scrolling, the checkout thumbnail, keyboard focus and page transitions during ticket selection.
- The purchase tests cover adding and removing tickets on the map, restoring an explicitly emptied basket, editing a seat past the first four rows and checking its number on the receipt.
- Discovery tests cover visible alternatives, saved location, keyboard and touch suggestions, price limits on numbered seats and the return path to search results. They follow the same price from the featured event through zone selection and checkout.
- Resale tests cover listing, withdrawal across tabs, rejection, purchase by a second account and the original holder losing access.

These tests use local demo data and simulated payments. They do not cover a physical camera or synchronization between separate devices.

## Performance checks

Run `npm run perf` with the same Playwright browser setup as the browser tests. It uses a local poster for consistent timing. Run `npm run perf -- --real-images` to measure the real photos bundled in `public/covers`. The [demo photo list](src/app/data-access/mock/demo-covers.ts) maps the original URLs, including ones in existing browser storage, to responsive AVIF files. New demo photos need 160, 320, 384, 768 and 1280 px versions named `<photo-id>-<width>.avif`. To compare an existing production build, run `node scripts/performance.mjs path/to/browser --real-images`. Use the same image mode, browser and machine for both runs.

The script serves the build on loopback with gzip compression. It takes the median of three cold loads per page for the demo selector, Explore, the queue, event details and checkout. The navigation measurement starts when the buyer selects Lucía. The test uses a 390 × 844 mobile viewport at 2× pixel density, 4 Mbps download, 80 ms latency and 4× CPU slowdown. It reports first and largest contentful paint, layout shifts during load, compressed HTML, JS and CSS bytes and request counts. `TTFB` measures the wait for the first byte. `FCP − TTFB` isolates the time from that byte to the first visible content.

Add `--operations` to measure the organizer dashboard, the event picker at the gate and the scanner with their respective demo accounts. For example, run `npm run perf -- --operations --real-images --check`. The page timing and layout limits also apply to these routes. The photo budgets below apply to buyer routes only. The scanner starts with the camera off.

The performance suite requests each public route's prerendered HTML or the private client shell. Both inline the initial styles and preload the full stylesheet. Angular removes the preview once the first view is ready. These measurements cover the static deployment. They do not include Node request-time rendering.

The first paint can be the Bolexa header. A poster or checkout title can be the largest paint. The separate `Vista (ms)` column records the first animation frame after the home headline, the first catalog card, ticket options or checkout actions enter the DOM. Use `Vista − TTFB` to compare how quickly the page becomes available after receiving the first byte. Use the browser tests to verify interactions.

For the unchanged demo catalog, home and direct event links share the poster crop and title with the Angular page. Explore can show the first list thumbnail or grid cover. Searches, sorting and filters skip this hint. The [initial cover hint](src/app/core/navigation/initial-cover.ts) uses the same responsive candidates and respects data saving. Checkout only previews a generic heading for known demo events without stored data or an explicit account. Prices, ticket selection and personal information come from the application. The production checks hold back the full stylesheet, compare title placement and image URLs across startup, and verify that a failed download offers a retry.

The navigation check focuses each control for 700 ms before clicking. It measures the time from the click to the first frame with the waiting room, ticket options or checkout controls in the DOM. A separate check reads a sample QR three times and reports the longest main thread task per read. Zero means no task reached 50 ms. These lab measurements exclude backend latency. Only development builds simulate the delay on mock reads.

Use `npm run build` for deployment. The [postbuild script](scripts/route-preloads.mjs) reads Angular's build statistics and adds module preload hints for the requested home, Explore, queue, event or checkout page. With an active demo profile, it also prepares the organizer dashboard, organizer events, gate event picker or scanner on direct visits. The hints load modules only. Angular still checks access and resolves the event and user data. Publish only `dist/bolexa-web/browser`. Netlify uses [cache headers](public/_headers) for fingerprinted scripts and styles, with a week of browser caching for local covers and fonts. Change the file name when replacing an image or font before that cache expires. [Angular build budgets](angular.json) warn above 349 kB of uncompressed initial assets and fail the production build above 350 kB. Global CSS has a separate size budget. The scanner loads its ES module decoder in a worker on the first scan. Browsers that block workers use a lazy fallback.

Production builds enforce limits on the static JS and global CSS for each entry. Each file counts once, including the shared shell. Images, fonts and modules loaded after interaction are excluded. The build also checks that checkout loads the ticket editor on demand. Checkout displays its own loading skeleton and only loads the shared error and empty states if the event lookup fails or the event is unavailable. The production tests verify that a missing state module cannot block a valid checkout and that retry preserves the URL.

| Page     | Compressed JS and CSS | Requests |
| -------- | --------------------: | -------: |
| Home     |                140 kB |       32 |
| Explore  |                140 kB |       32 |
| Event    |                147 kB |       35 |
| Queue    |                139 kB |       33 |
| Checkout |                139 kB |       33 |

Run `npm run perf:check` on an idle machine for browser timing checks. The script exits with an error if the median first paint of content exceeds 1.8 s, largest contentful paint exceeds 2.5 s, layout shift exceeds 0.05 or any of the three navigation steps exceeds 400 ms. The journey measures home to queue, accepted turn to event and event to checkout. It excludes time spent waiting in line and uses native browser timestamps for each transition. Use `npm run perf -- --check --real-queue` to wait through the full demo queue in each run. The demo payment has a separate 650 ms budget from form submission to the first frame with a ticket link on the receipt. This includes local inventory validation and issuance. It does not measure a payment provider.

The compiled checkout checks also hold the inventory lock and verify that loading the receipt code never displays a confirmation before the order is saved. Speculative downloads are skipped offline, on 2G and with data saver enabled.

To include photo budgets, use `npm run perf -- --check --real-images` with network access. Limits are 100 kB each for home and the default mobile Explore list, 60 kB each for the waiting room and event details and 20 kB for checkout. Cold event and checkout measurements use Final de Temporada so they cover the direct purchase path.

## Frontend responsibilities

- [Ticket selection](src/app/features/consumer/ticket-selection.ts) holds quantities and numbered seats for one page. Both event detail and checkout derive the picker, order lines and URL from that state. Each page handles its own navigation. [Seat holds](src/app/features/consumer/seat-hold.ts) retain the original expiry across navigation.
- [Pricing](src/app/data-access/pricing/checkout-pricing.ts) quotes the cost of one ticket with service included. The catalog, budget filters, seat map and organizer preview use that quote. For multiple tickets, checkout rounds the service fee once on the order subtotal. The [order summary](src/app/shared/ui/order-summary/order-summary.ts) displays supplied totals. Confirmation uses the amounts saved with the order.
- [Buyer contact fields](src/app/features/consumer/buyer-contact-fields/buyer-contact-fields.ts) send edits to profile or checkout. The parent owns validation and saving. The same separation keeps account data and persistence outside the shared favorite button.
- The [event form](src/app/features/organizer/event-form/event-form.ts) owns the draft, validation and publication. Its child components present ticket types, zone order, preview and prices. Preview and publication review share the same price list.

## Demo Roles

Use the selector at `/` or `/demo`. Open separate tabs for each part of a transfer or admission.

- **Lucía Rojas** starts without purchases. **Andrea Perez** starts with two active tickets for Caracas Music Fest. Both cards adapt to invitations, payments, listings and ownership changes.
- Organizer: `Producciones Avila`
- Scanner: `Carlos Entrada`

Organizer and scanner routes are protected by demo role guards. Switch roles before opening those sections.

## Key Routes

- `/` demo selector on a fresh load, marketplace home through **Inicio** or in the public build
- `/demo` switch roles, open the guide or reset the interactive demo
- `/events` event list
- `/events/caracas-music-fest` event detail
- `/checkout/event-caracas-music-fest` checkout
- `/my-tickets` consumer tickets, invitations, calendar downloads and directions
- `/resale` local resale simulation at the original unit price. See the [walkthrough and production limits](docs/reventa.md).
- `/security` buyer security center. Use `/security/report` to record a suspicious domain, `/security/new` to open a case and `/security/history` to review changes of ownership. Cases stay in this browser.
- `/notifications` buyer notifications and unread filter
- `/organizer/dashboard` organizer dashboard
- `/organizer/events` organizer events
- `/scan/events` scanner event selector
- `/scan/events/event-caracas-music-fest/scanner?qr=BLX-CMF-GEN-1001` scanner with sample QR

## Open product decisions

- [ ] **Resale pricing** — [Compare the options and decide who sets the price](docs/reventa.md#precio-de-reventa-pendiente) before designing the resale BFF or enabling payments. The current fixed unit price is temporary.

## Demo Happy Path

1. Open `/` and choose **Comprador → Mi primera compra** with Lucía on a fresh demo.
2. Open Caracas Music Fest, join the queue and wait for **Entrar a la venta**.
3. Buy one General ticket using the simulated payment, then open **Ver entrada QR**.
4. Expand **Ver código manual** and copy the issued code. In a second tab, open `/`, choose **Personal de acceso** and select the same event.
5. Validate the code, confirm admission, then scan it again to see how duplicate entry is handled.
6. In a third tab, choose **Organizador** to review event sales.

For a quick scan without a new purchase, **Guía de la demo** offers a shortcut with Andrea's sample ticket `BLX-CMF-GEN-1001`.

## Buyer notifications

1. As Andrea, open the bell and mark all notifications as read.
2. Open an active ticket in Mis entradas and invite Lucía.
3. Switch to Lucía and open the bell. Follow Responder to accept the invitation in Mis entradas.
4. Switch back to Andrea. The bell shows the response. Only Andrea sees the original order.
5. As the organizer, change the start time for the same event and save. Each current holder receives one update, even if they hold several tickets.

The inbox shows the latest payment status per order, pending invitations, responses and event updates. Read state belongs to each demo profile in this browser. Resetting the demo clears these changes. No email or push notification is sent.

## Mock Data

The demo store is persisted in `localStorage` under `bolexa.mock-db.v1`. Use **Reiniciar demo** in the selector only when all tabs can discard their progress.

Sample QR: `BLX-CMF-GEN-1001`.

## Documentation

- Frontend tickets: `../docs/frontend-tickets.md` (FE-001 through FE-086)
- Frontend improvements (rationale and IMP mapping): `../docs/frontend-improvements.md`
- BFF tickets: `../docs/bff-tickets.md`
- Design system notes: `../docs/opendesign-design-system.md`
