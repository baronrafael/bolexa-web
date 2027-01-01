import { securityHeaders, writeNetlifyRules } from '../server/security-headers.ts';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createInitialMockDatabase } from '../src/app/data-access/mock/mock-data.ts';
import { appLabels } from '../src/app/core/content/app-labels.ts';
import { isOnSale } from '../src/app/data-access/event-availability.ts';
import { coverImage, coverSizes } from '../src/app/shared/ui/cover-sources.ts';

// Derive the main module and requested page dependencies from Angular's build.
// Preloading a module does not evaluate the route, fetch its data or bypass guards.
const root = process.argv[2] ?? 'dist/bolexa-web';
const index = join(root, 'browser/index.html');
const html = readFileSync(index, 'utf8');
const { outputs } = JSON.parse(readFileSync(join(root, 'browser-stats.json'), 'utf8'));

function imports(entry) {
  const files = new Set();
  function visit(file) {
    if (files.has(file)) return;
    files.add(file);
    for (const dep of outputs[file].imports) {
      if (dep.kind === 'import-statement' && !dep.external) visit(dep.path);
    }
  }
  const file = Object.keys(outputs).find((key) => outputs[key].entryPoint === entry);
  if (!file) throw new Error('No build entry for ' + entry);
  visit(file);
  return files;
}

const initial = imports('src/main.ts');
function page(name, feature = 'consumer', layout = 'public') {
  const shell = imports(`src/app/core/layout/${layout}-shell/${layout}-shell.ts`);
  const route = imports(`src/app/features/${feature}/${name}/${name}.ts`);
  // Staff route definitions are lazy too. Preload them alongside their own pages.
  const children =
    layout === 'public' ? [] : imports(`src/app/features/${feature}/${feature}.routes.ts`);
  return [...new Set([...children, ...shell, ...route])].filter((file) => !initial.has(file));
}

// Only the public, unchanged demo catalog is predictable before Angular has read local preferences.
function preloadCover(posters, sizes) {
  const network = navigator.connection;
  if (network?.saveData || network?.effectiveType?.includes('2g')) return;
  const path = location.pathname.replace(/\/$/, '');
  const cover = posters[path];
  if (!cover) return;
  try {
    if (localStorage.getItem('bolexa.mock-db.v1')) return;
  } catch {
    return;
  }
  function add(srcset, width, title) {
    if (!srcset) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    link.dataset.firstCover = title ?? '';
    link.imageSizes = width;
    link.imageSrcset = srcset;
    link.fetchPriority = 'high';
    document.head.append(link);
  }
  if (path === '/events') {
    const params = new URLSearchParams(location.search);
    if ([...params.keys()].some((key) => key !== 'view')) return;
    const view = params.get('view') || (matchMedia('(max-width:639px)').matches ? 'list' : 'grid');
    if (view === 'list' || view === 'grid') add(cover[view], sizes[view]);
    return;
  }
  add(cover.srcset, path ? sizes.poster : sizes.hero, cover.title);
}
function preload(core, home, catalog, event, checkout, queue, gatedPaths, staff, receipt) {
  function add(href, priority) {
    const link = document.createElement('link');
    link.rel = 'modulepreload';
    link.href = href;
    link.fetchPriority = priority;
    document.head.append(link);
  }
  // Queue Angular after the fonts and first cover so the preload scanner
  // doesn't put the entire JS graph ahead of the responsive image.
  for (const href of core) add(href, 'auto');
  if (navigator.connection?.saveData) return;
  // Warm the module graph together. WebKit may retain failed modulepreload links
  // across a retry after reconnection. Native imports let a fresh document recover.
  document.addEventListener(
    'bolexa:prepare-receipt',
    () => {
      // The normal checkout and router imports still handle failures and show recovery.
      for (const file of receipt) void import('./' + file).catch(() => {});
    },
    { once: true },
  );
  const paths = location.pathname.split('/').filter(Boolean);
  let files;
  if (gatedPaths.includes(paths.join('/'))) files = queue;
  else if (!paths.length) files = home;
  else if (paths.length === 1 && paths[0] === 'events') files = catalog;
  else if (paths.length === 2 && paths[0] === 'events') files = event;
  else if (paths.length === 2 && paths[0] === 'checkout') files = checkout;
  else if (paths[0] === 'scan' || paths[0] === 'organizer') {
    let path = paths.join('/').replace(/^scan\/events\/[^/]+\/scanner$/, 'scan/scanner');
    if (paths[0] === 'organizer' && paths[1] === 'events' && paths[2]) {
      path =
        path === 'organizer/events/new'
          ? 'organizer/events/:id/edit'
          : ['organizer/events/:id', ...paths.slice(3)].join('/');
    }
    files = staff[path];
    if (!files || navigator.connection?.effectiveType?.includes('2g')) return;
    try {
      if (!localStorage.getItem('bolexa.current-user-id.v1')) return;
    } catch {
      return;
    }
  } else return;

  for (const href of files) add(href, 'low');
}

function preview(checkout) {
  const start = document.querySelector('.startup');
  if (!start) return;
  if (start.dataset.page === 'checkout') {
    const id = /^\/checkout\/([^/]+)\/?$/.exec(location.pathname)?.[1];
    if (!checkout.ids.includes(id)) return;
    try {
      if (
        localStorage.getItem('bolexa.mock-db.v1') ||
        localStorage.getItem('bolexa.current-user-id.v1')
      )
        return;
    } catch {
      return;
    }
    const header = start.querySelector('.purchase-start');
    header.querySelector('.page-title').textContent = checkout.title;
    header.querySelector('p').textContent = checkout.description;
    header.hidden = false;
    return;
  }
  const hero = document.querySelector('link[data-first-cover]');
  if (start.matches('app-public-page')) {
    start.dataset.preview = '';
    if (!hero?.imageSrcset) {
      start.querySelector('main').hidden = true;
      start.querySelector('.work-start').hidden = false;
      return;
    }
    if (start.querySelector('.detail-start')) start.dataset.page = 'events';
    if (start.querySelector('.catalog-start'))
      start.dataset.view =
        new URLSearchParams(location.search).get('view') ||
        (matchMedia('(max-width:639px)').matches ? 'list' : 'grid');
  }
  if (!hero?.imageSrcset) return;
  const detail = start.dataset.page === 'events';
  const selector = detail ? '.detail-start' : start.dataset.view ? '.catalog-start' : '.home-start';
  const section = start.querySelector(selector);
  const image = section.querySelector('img');
  image.onerror = () => (image.hidden = true);
  image.loading = 'eager';
  image.fetchPriority = 'high';
  image.sizes = hero.imageSizes;
  image.srcset = hero.imageSrcset;
  image.hidden = false;
  const caption = section.querySelector('.poster-title');
  if (caption) caption.textContent = hero.dataset.firstCover;
  if (detail) {
    start.querySelector('.work-start').hidden = true;
    section.hidden = false;
  }
}

// Count each static dependency once per cold entry, including shared JS and global CSS.
const budgets = {
  home: { kb: 140, requests: 32 },
  'events-list': { kb: 140, requests: 32 },
  'event-detail': { kb: 147, requests: 35 },
  'checkout-page': { kb: 139, requests: 33 },
  'sale-queue': { kb: 139, requests: 33 },
};
const sizes = new Map();
function gzipSize(file) {
  if (!sizes.has(file)) sizes.set(file, gzipSync(readFileSync(join(root, 'browser', file))).length);
  return sizes.get(file);
}
const routes = Object.keys(budgets).map((name) => {
  const modules = page(name);
  if (outputs['main.js']) return modules; // Unhashed local build.
  const files = new Set([...initial, ...imports('angular:styles/global:styles'), ...modules]);
  const kb = [...files].reduce((total, file) => total + gzipSize(file), 0) / 1000;
  const budget = budgets[name];
  const report = `${name} — ${kb.toFixed(1)} / ${budget.kb} kB gzip, ${files.size} / ${budget.requests} requests`;
  console.log(report);
  if (kb > budget.kb || files.size > budget.requests)
    throw new Error('Route budget exceeded — ' + report);
  if (
    name === 'checkout-page' &&
    [...files].some(
      (file) => outputs[file].inputs['src/app/features/consumer/ticket-options/ticket-options.ts'],
    )
  )
    throw new Error('Checkout must defer the ticket editor until opened.');
  return modules;
});
const organizerPage = (name) => page(name, 'organizer', 'organizer');
const staff = {
  'organizer/dashboard': organizerPage('dashboard'),
  'organizer/events': organizerPage('events'),
  'organizer/events/:id': organizerPage('event-detail'),
  'organizer/events/:id/edit': organizerPage('event-form'),
  'organizer/events/:id/ticket-types': organizerPage('ticket-types'),
  'organizer/events/:id/orders': organizerPage('orders'),
  'organizer/events/:id/attendees': organizerPage('attendees'),
  'organizer/events/:id/reports': organizerPage('reports'),
  'scan/events': page('events', 'scanner', 'scanner'),
  'scan/scanner': page('scanner-page', 'scanner', 'scanner'),
};
const core = [...initial].filter((file) => outputs[file].entryPoint !== 'src/main.ts');
const events = createInitialMockDatabase()
  .events.filter(isOnSale)
  .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
const gated = events
  .filter((e) => e.requiresQueue)
  .flatMap((e) => ['events/' + e.slug, 'checkout/' + e.id]);
// This script also runs when the shopper came from another page via SPA navigation.
const checkoutFiles = new Set([...initial, ...page('checkout-page')]);
const receipt = [
  ...new Set([
    ...imports('src/app/data-access/repositories/order-fulfillment.ts'),
    ...imports('src/app/features/consumer/confirmation/confirmation.ts'),
  ]),
].filter((file) => !checkoutFiles.has(file));
const args = JSON.stringify([core, ...routes, gated, staff, receipt]).replaceAll('<', '\\u003c');
const script = `<script data-route-preloads>(${preload})(...${args})</script>`;
if (!html.includes('data-route-preloads')) {
  const posters = Object.fromEntries(
    events.map((event) => [
      '/events/' + event.slug,
      { title: event.title, srcset: coverImage(event.coverImageUrl, 'poster').srcset },
    ]),
  );
  if (events.length) {
    const first = events[0].coverImageUrl;
    posters[''] = { title: events[0].title, srcset: coverImage(first, 'hero').srcset };
    posters['/events'] = {
      list: coverImage(first, 'thumbnail').srcset,
      grid: coverImage(first, 'card').srcset,
    };
  }
  const { title, description } = appLabels.checkout;
  const checkout = JSON.stringify({
    title,
    description,
    ids: events.filter((e) => !e.requiresQueue).map((e) => e.id),
  }).replaceAll('<', '\\u003c');
  const covers = JSON.stringify([posters, coverSizes]).replaceAll('<', '\\u003c');
  const hint = `<script data-cover-preload>(${preloadCover})(...${covers})</script>`;
  // Reuse the header mark for the tab icon so it doesn't compete with checkout modules.
  const mark =
    'data:image/svg+xml;base64,' + readFileSync(join(root, 'browser/bolexa.svg'), 'base64');
  const brand = '<style>html{--brand-mark:url(' + mark + ')}';
  // Angular inlines the startup CSS. Fetch the rest immediately, but only block
  // the application on it. Even on a slow connection the preview can paint first.
  const sheet = html.match(/<link rel="stylesheet" href="([^"]+)"[^>]*>/);
  if (!sheet) throw new Error('Global stylesheet not found in index.html');
  const preloadStyle = `<link rel="preload" as="style" href="${sheet[1]}">`;
  const applyStyle = `<link rel="stylesheet" href="${sheet[1]}">`;
  writeFileSync(
    index,
    html
      .replace('<style>', brand)
      .replace('href="bolexa.svg"', 'href="' + mark + '"')
      .replace('<link rel="icon"', hint + script + '<link rel="icon"')
      .replace(sheet[0], preloadStyle)
      .replace('</body>', `<script>(${preview})(${checkout})</script>${applyStyle}</body>`),
  );
}

// Generate the wallet worker from this build. Changes to the shell or the asset
// graph install a new cache before retiring the previous one.
const walletAssets = [
  ...new Set([
    ...initial,
    ...imports('src/app/data-access/mock/device-store.ts'),
    ...imports('src/app/core/layout/public-shell/public-shell.ts'),
    ...imports('src/app/features/consumer/wallet.ts'),
    ...imports('src/app/shared/ui/access-denied/access-denied.ts'),
    ...imports('angular:styles/global:styles'),
    'fonts/outfit-latin-wght-normal.woff2',
    'event-cover.svg',
  ]),
].map((file) => '/' + file);
const worker = readFileSync(new URL('./wallet-worker.js', import.meta.url), 'utf8');
const shell = readFileSync(index, 'utf8');
const headers = securityHeaders(shell);
writeFileSync(join(root, 'browser/_headers'), writeNetlifyRules(headers));
const manifest =
  'const walletHeaders=' +
  JSON.stringify(headers) +
  ';\n' +
  'const walletAssets=' +
  JSON.stringify(walletAssets) +
  ';\nconst walletShell=' +
  JSON.stringify(shell) +
  ';\n';
const version = createHash('sha256')
  .update(manifest + worker)
  .digest('hex')
  .slice(0, 16);
writeFileSync(
  join(root, 'browser/wallet-sw.js'),
  manifest + 'const walletCache="bolexa-wallet-' + version + '";\n' + worker,
);
