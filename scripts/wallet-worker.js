/* global walletAssets, walletShell, walletCache, walletHeaders */
// The build supplies an account-neutral shell and only its fingerprinted wallet dependencies.
// Never cache navigation responses, order data, QR images or requests to other origins.
const resources = new Set(walletAssets.map((path) => new URL(path, self.location.origin).href));

async function prepare() {
  const cache = await caches.open(walletCache);
  const present = new Set((await cache.keys()).map((request) => request.url));
  const missing = [...resources].filter((url) => !present.has(url));
  if (missing.length) await cache.addAll(missing);
  // Netlify can return a successful HTML fallback for a missing script.
  await Promise.all(
    [...resources].map(async (url) => {
      const response = await cache.match(url);
      const mime = response?.headers.get('content-type') ?? '';
      const expected = url.endsWith('.js')
        ? /javascript/
        : url.endsWith('.css')
          ? /text\/css/
          : url.endsWith('.svg')
            ? /image\/svg/
            : /font|woff|octet-stream/;
      if (!expected.test(mime)) {
        await cache.delete(url);
        throw new Error('Recurso de entrada no disponible');
      }
    }),
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(prepare().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const old = (await caches.keys()).filter(
        (key) => key.startsWith('bolexa-wallet-') && key !== walletCache,
      );
      await Promise.all(old.map((key) => caches.delete(key)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  if (event.data !== 'check-wallet' || !event.ports[0]) return;
  const port = event.ports[0];
  event.waitUntil(
    prepare().then(
      () => port.postMessage(true),
      () => port.postMessage(false),
    ),
  );
});

function offlinePage() {
  return new Response(walletShell, {
    headers: {
      ...walletHeaders,
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' && /^\/my-tickets(?:\/[^/]+)?\/?$/.test(url.pathname)) {
    // At a crowded venue the radio can be connected without a working data path.
    event.respondWith(
      fetch(request, { signal: AbortSignal.timeout?.(4000) }).then(
        (response) => (response.status >= 500 ? offlinePage() : response),
        offlinePage,
      ),
    );
  } else if (resources.has(request.url)) {
    event.respondWith(
      caches.match(request, { cacheName: walletCache }).then((hit) => hit ?? fetch(request)),
    );
  }
});
