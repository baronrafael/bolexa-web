import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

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

function preload(home, event, checkout) {
  if (navigator.connection?.saveData) return;
  const paths = location.pathname.split('/').filter(Boolean);
  let files;
  if (!paths.length) files = home;
  else if (paths.length === 2 && paths[0] === 'events') files = event;
  else if (paths.length === 2 && paths[0] === 'checkout') files = checkout;
  else return;

  // Give the initial stylesheet a head start before queuing the page modules.
  requestAnimationFrame(() => {
    for (const href of files) {
      const link = document.createElement('link');
      link.rel = 'modulepreload';
      link.href = href;
      document.head.append(link);
    }
  });
}

const routes = ['home', 'event-detail', 'checkout-page'].map(page);
const args = JSON.stringify(routes).replaceAll('<', '\\u003c');
const script = `<script data-route-preloads>(${preload})(...${args})</script>`;
if (!html.includes('data-route-preloads')) {
  writeFileSync(index, html.replace('</body>', script + '</body>'));
}
