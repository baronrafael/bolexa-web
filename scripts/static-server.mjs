import { readFileSync, readdirSync } from 'node:fs';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

if (import.meta.main) staticServer().listen(4355, '127.0.0.1');

// Serve the prerendered routes and the neutral application shell as in the static deployment.
export function staticServer(root = 'dist/bolexa-web/browser') {
  const mime = {
    html: 'text/html; charset=utf-8',
    js: 'text/javascript',
    css: 'text/css',
    avif: 'image/avif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    png: 'image/png',
    ico: 'image/x-icon',
    woff2: 'font/woff2',
  };
  // Exercise the generated global Netlify rules on the actual production assets.
  const headers = Object.fromEntries(
    readFileSync(join(root, '_headers'), 'utf8')
      .split(/\r?\n\r?\n/)[0]
      .split(/\r?\n/)
      .slice(1)
      .map((line) => {
        const i = line.indexOf(':');
        return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
      }),
  );
  const assets = new Map();
  for (const name of readdirSync(root, { recursive: true })) {
    const type = mime[name.split('.').at(-1)];
    if (type) {
      assets.set('/' + name.replaceAll('\\', '/'), {
        type,
        data: gzipSync(readFileSync(join(root, name))),
      });
    }
  }
  return createServer((request, response) => {
    const path = request.url.split('?')[0];
    // WebKit on Windows loads video outside Playwright's request interception.
    // Only the local test server exposes this short clip, never the site build.
    if (import.meta.main && path === '/test-camera.mp4') {
      const clip = readFileSync('e2e/fixtures/cmf-general-1001.mp4');
      response.writeHead(200, {
        ...headers,
        'Content-Type': 'video/mp4',
        'Content-Length': clip.length,
      });
      return response.end(clip);
    }
    const asset =
      // A service worker forwarding a navigation may set Sec-Fetch-Dest to "empty".
      request.headers['sec-fetch-dest'] === 'document' ||
      request.headers.accept?.includes('text/html')
        ? (assets.get(path.replace(/\/$/, '') + '/index.html') ??
          assets.get('/app.html') ??
          assets.get('/index.html'))
        : assets.get(path);
    if (!asset) return response.writeHead(404).end();
    response.writeHead(200, { ...headers, 'Content-Type': asset.type, 'Content-Encoding': 'gzip' });
    response.end(asset.data);
  });
}
