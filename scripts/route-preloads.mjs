import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { createInitialMockDatabase } from '../src/app/data-access/mock/mock-data.ts';
import { isOnSale } from '../src/app/data-access/event-availability.ts';
import { coverImage, coverSizes } from '../src/app/shared/ui/cover-sources.ts';

// Angular preloads the static graph for main. Start the requested public page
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
const shell = imports('src/app/core/layout/public-shell/public-shell.ts');
function page(name) {
  const route = imports(`src/app/features/consumer/${name}/${name}.ts`);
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
  add(cover, path ? sizes.poster : sizes.hero, 'high');
  if (!path) for (const next of alternatives) add(next, sizes.featured, 'low');
}
function preload(home, event, checkout) {
  if (navigator.connection?.saveData) return;
  const paths = location.pathname.split('/').filter(Boolean);
  let files;
  if (!paths.length) files = home;
  else if (paths.length === 2 && paths[0] === 'events') files = event;
  else if (paths.length === 2 && paths[0] === 'checkout') files = checkout;
  else return;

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
  if (location.pathname !== '/') return;
  const hero = document.querySelector('link[data-first-cover]');
  if (!hero?.imageSrcset) return;
  const image = new Image();
  image.alt = '';
  image.sizes = hero.imageSizes;
  image.srcset = hero.imageSrcset;
  document.querySelector('.startup .poster-art')?.append(image);
}

// Count each static dependency once per cold entry, including shared JS and global CSS.
const budgets = {
  home: { kb: 140, requests: 32 },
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
const args = JSON.stringify(routes).replaceAll('<', '\\u003c');
const script = `<script data-route-preloads>(${preload})(...${args})</script>`;
if (!html.includes('data-route-preloads')) {
  const events = createInitialMockDatabase()
    .events.filter(isOnSale)
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const posters = Object.fromEntries(
    events.map((e) => ['/events/' + e.slug, coverImage(e.coverImageUrl, 'poster').srcset]),
  );
  if (events.length) posters[''] = coverImage(events[0].coverImageUrl, 'hero').srcset;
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
