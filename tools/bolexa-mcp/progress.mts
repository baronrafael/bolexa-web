import { readFileSync } from 'node:fs';

// Fixed project files only. The assistant cannot request files or run project scripts.
export function progress() {
  const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  const text = readFileSync(
    new URL('../../docs/recorrido-por-rol.md', import.meta.url),
    'utf8',
  ).replaceAll('\r', '');
  const roles = text
    .split(/^## \d+\. /m)
    .slice(1)
    .map((part) => {
      const lines = part.split(/^## /m)[0].split('\n');
      const items = lines.filter((l) => /^- \[[ x]\] /.test(l));
      const finished = items.filter((l) => l.startsWith('- [x]')).length;
      return {
        rol: lines[0],
        verificadas: finished,
        abiertas: items.length - finished,
        total: items.length,
        siguiente:
          items
            .find((l) => l.startsWith('- [ ] '))
            ?.slice(6)
            .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') ?? null,
      };
    });
  if (!roles.length || roles.some((r) => !r.total))
    throw new Error('Revisar el formato del recorrido por rol');
  return {
    proyecto: manifest.name,
    angular: manifest.dependencies['@angular/core'],
    node: manifest.engines.node,
    verificadas: roles.reduce((n, r) => n + r.verificadas, 0),
    total: roles.reduce((n, r) => n + r.total, 0),
    roles,
    fuente: 'docs/recorrido-por-rol.md',
  };
}
