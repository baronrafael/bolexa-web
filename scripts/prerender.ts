import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { publicCatalog, renderPublicPage } from '../server/public-page';
import { publicOrigin } from '../src/app/core/content/public-metadata';

async function prerender() {
  const root = join(process.argv[2] ?? 'dist/bolexa-web', 'browser');
  const shell = readFileSync(join(root, 'index.html'), 'utf8');
  if (shell.includes('<app-public-page') || !shell.includes('data-route-preloads')) {
    throw new Error('Run npm run build to regenerate the unrendered, optimized entry point.');
  }
  writeFileSync(join(root, 'app.html'), shell);
  const events = publicCatalog();
  const routes = ['/', '/events', ...events.map((e) => e.path)];
  for (const path of routes) {
    const html = await renderPublicPage(shell, path, events);
    if (!html) throw new Error('Missing page ' + path);
    const dir = join(root, path);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'index.html'), html);
  }
  // Do not publish a sitemap of fictional events or private application routes.
  // publicCatalog validates every slug before interpolating it here.
  const urls = routes.map((path) => '<url><loc>' + publicOrigin + path + '</loc></url>').join('\n');
  writeFileSync(
    join(root, '../sitemap-preview.xml'),
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
      urls +
      '\n</urlset>\n',
  );
  console.log(routes.length + ' páginas públicas prerenderizadas para ' + publicOrigin);
}

prerender().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
