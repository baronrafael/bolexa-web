import { createServer } from 'node:http';
import { readFileSync, readdirSync } from 'node:fs';
import { join, extname } from 'node:path';
import { securityHeaders } from './security-headers';
import { renderPublicPage } from './public-page';

const types = new Map(
  Object.entries({
    '.js': 'text/javascript',
    '.css': 'text/css',
    '.avif': 'image/avif',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff2': 'font/woff2',
    '.txt': 'text/plain',
  }),
);

// Local adapter for request-time rendering. Only files discovered in the browser
// output are served. No request host, cookies or query parameters enter the page.
export function createPublicServer(root = 'dist/bolexa-web/browser') {
  const shell = readFileSync(join(root, 'app.html'), 'utf8');
  const headers = securityHeaders(shell);
  const assets = new Map<string, { file: string; type: string }>();
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    const type = types.get(extname(file));
    if (type) assets.set('/' + file.replaceAll('\\', '/'), { type, file: join(root, file) });
  }
  return createServer(async (req, res) => {
    for (const [key, value] of Object.entries(headers)) res.setHeader(key, value);
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const path = (req.url ?? '/').split('?')[0].replace(/\/$/, '') || '/';
    const privateRoute =
      /^\/(?:checkout|profile|access-denied|my-tickets|security|resale|notifications|favorites|sell|organizer|scan)(?:\/|$)/.test(
        path,
      );
    try {
      const asset = assets.get(path);
      if (asset) {
        const body = readFileSync(asset.file);
        res.writeHead(200, { 'Content-Type': asset.type }).end(body);
        return;
      }
      const isPublic = /^\/(?:events(?:\/[a-z0-9-]+)?)?$/.test(path);
      const page = isPublic ? await renderPublicPage(shell, path) : null;
      const status = page || privateRoute ? 200 : 404;
      res
        .writeHead(status, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': page ? 'public, max-age=0, must-revalidate' : 'private, no-store',
          'X-Robots-Tag': 'noindex, nofollow',
        })
        .end(page ?? shell);
    } catch (error) {
      console.error('Could not render public page', error);
      res.writeHead(503, { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' }).end();
    }
  });
}
