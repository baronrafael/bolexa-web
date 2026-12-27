import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createInitialMockDatabase } from '../src/app/data-access/mock/mock-data.ts';
import { isOnSale } from '../src/app/data-access/event-availability.ts';
import { coverImage, coverSizes } from '../src/app/shared/ui/cover-sources.ts';

// Angular preloads the static graph for main. Start the requested page
// alongside it without evaluating the route, fetching its data or bypassing guards.
const root = process.argv[2] ?? 'dist/bolexa-web';
const index = join(root, 'browser/index.html');
const html = readFileSync(index, 'utf8');
const { outputs } = JSON.parse(readFileSync(join(root, 'stats.json'), 'utf8'));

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
  return [...new Set([...shell, ...route])].filter((file) => !initial.has(file));
}

// Only the public, unchanged demo catalog is predictable before Angular has read local preferences.
function preloadCover(posters, sizes, alternatives) {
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
  function add(srcset, width, priority) {
    if (!srcset) return;
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'image';
    if (priority === 'high') link.dataset.firstCover = '';
    link.imageSizes = width;
    link.imageSrcset = srcset;
    link.fetchPriority = priority;
    document.head.append(link);
  }
  if (path === '/events') {
    const params = new URLSearchParams(location.search);
    if ([...params.keys()].some((key) => key !== 'view')) return;
    const view = params.get('view') || (matchMedia('(max-width:639px)').matches ? 'list' : 'grid');
    if (view === 'list' || view === 'grid') add(cover[view], sizes[view], 'high');
    return;
  }
  add(cover, path ? sizes.poster : sizes.hero, 'high');
  if (!path) for (const next of alternatives) add(next, sizes.featured, 'low');
}
function preload(home, catalog, event, checkout, staff) {
  if (navigator.connection?.saveData) return;
  const paths = location.pathname.split('/').filter(Boolean);
  let files;
  if (!paths.length) files = home;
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

  // Queue the requested page during parsing, leaving fonts, CSS and main at normal priority.
  for (const href of files) {
    const link = document.createElement('link');
    link.rel = 'modulepreload';
    link.href = href;
    link.fetchPriority = 'low';
    document.head.append(link);
  }
}

function preview() {
  const target =
    location.pathname === '/' ? '.startup .poster-art' : '.startup[data-view] .event-grid span';
  const poster = document.querySelector(target);
  if (!poster) return;
  const hero = document.querySelector('link[data-first-cover]');
  if (!hero?.imageSrcset) return;
  const image = new Image();
  image.alt = '';
  image.sizes = hero.imageSizes;
  image.srcset = hero.imageSrcset;
  poster.append(image);
}

// Count each static dependency once per cold entry, including shared JS and global CSS.
const budgets = {
  home: { kb: 140, requests: 32 },
  'events-list': { kb: 140, requests: 32 },
  'event-detail': { kb: 147, requests: 35 },
  'checkout-page': { kb: 141, requests: 36 },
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
const args = JSON.stringify([...routes, staff]).replaceAll('<', '\\u003c');
const script = `<script data-route-preloads>(${preload})(...${args})</script>`;
if (!html.includes('data-route-preloads')) {
  const events = createInitialMockDatabase()
    .events.filter(isOnSale)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const posters = Object.fromEntries(
    events.map((e) => ['/events/' + e.slug, coverImage(e.coverImageUrl, 'poster').srcset]),
  );
  if (events.length) {
    const first = events[0].coverImageUrl;
    posters[''] = coverImage(first, 'hero').srcset;
    posters['/events'] = {
      list: coverImage(first, 'thumbnail').srcset,
      grid: coverImage(first, 'card').srcset,
    };
  }
  const alternatives = events
    .slice(1, 3)
    .map((e) => coverImage(e.coverImageUrl, 'thumbnail').srcset);
  const covers = JSON.stringify([posters, coverSizes, alternatives]).replaceAll('<', '\\u003c');
  const hint = `<script data-cover-preload>(${preloadCover})(...${covers})</script>`;
  // Share the tiny mark across the initial header and the app without another round trip.
  const mark = readFileSync(join(root, 'browser/bolexa.svg'), 'base64');
  const brand = '<style>html{--brand-mark:url(data:image/svg+xml;base64,' + mark + ')}';
  writeFileSync(
    index,
    html
      .replace('<style>', brand)
      .replace('<link rel="icon"', hint + script + '<link rel="icon"')
      .replace('</body>', `<script>(${preview})()</script></body>`),
  );
}
