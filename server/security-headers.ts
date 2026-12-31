import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { coverOrigin } from '../src/app/data-access/cover-policy';

// Only trust scripts from the build template. Route data and rendered content
// never contribute to the allowlist. Browsers normalize CRLF before hashing.
export function securityHeaders(shell: string): Record<string, string> {
  const hashes = new Set<string>();
  for (const [, attrs, body] of shell.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
    if (/\bsrc\s*=|application\/(?:ld\+)?json/i.test(attrs) || !body.trim()) continue;
    const hash = createHash('sha256').update(body.replace(/\r\n?/g, '\n')).digest('base64');
    hashes.add("'sha256-" + hash + "'");
  }
  if (!hashes.size) throw new Error('Missing build template scripts');
  return {
    'Content-Security-Policy': [
      "default-src 'none'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "script-src 'self' " + [...hashes].join(' '),
      "script-src-attr 'none'",
      // Angular injects component styles and the public preview inlines critical CSS.
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: " + coverOrigin,
      "font-src 'self'",
      "connect-src 'self'",
      "worker-src 'self'",
      "manifest-src 'self'",
      "media-src 'self' blob:",
    ].join('; '),
    'X-Frame-Options': 'DENY',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy':
      'camera=(self), microphone=(), geolocation=(), display-capture=(), payment=()',
  };
}

export function writeNetlifyRules(headers: Record<string, string>) {
  const base = readFileSync('public/_headers', 'utf8');
  return (
    '/*\n' +
    Object.entries(headers)
      .map(([name, value]) => '  ' + name + ': ' + value)
      .join('\n') +
    '\n\n' +
    base
  );
}
