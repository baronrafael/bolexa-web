import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';

// Exercise real JSON-RPC over stdio, including startup and validation, without a network listener.
const proc = spawn(
  process.execPath,
  ['--import', 'tsx', fileURLToPath(new URL('server.mts', import.meta.url))],
  { stdio: ['pipe', 'pipe', 'inherit'] },
);
const replies = createInterface({ input: proc.stdout })[Symbol.asyncIterator]();
let sequence = 0;
function send(data: object) {
  proc.stdin.write(JSON.stringify({ jsonrpc: '2.0', ...data }) + '\n');
}
async function request(method: string, params: object) {
  const id = ++sequence;
  send({ method, params, id });
  const { value, done } = await replies.next();
  assert.ok(!done, 'Server exited before responding');
  const response = JSON.parse(value);
  assert.equal(response.id, id);
  return response;
}
async function call(name: string, args: object = {}) {
  const { result, error } = await request('tools/call', { name, arguments: args });
  assert.ok(!error && !result?.isError, JSON.stringify(error ?? result?.content));
  assert.deepEqual(JSON.parse(result.content[0].text), result.structuredContent);
  return result.structuredContent;
}
before(
  async () => {
    const init = await request('initialize', {
      protocolVersion: '2025-11-25',
      capabilities: {},
      clientInfo: { name: 'bolexa-tests', version: '1.0' },
    });
    assert.equal(init.result.serverInfo.name, 'bolexa');
    send({ method: 'notifications/initialized' });
  },
  { timeout: 10000 },
);
after(() => {
  proc.stdin.end();
  proc.kill();
});

test('offers only the four read-only tools', async () => {
  const { result } = await request('tools/list', {});
  assert.deepEqual(result.tools.map((t: { name: string }) => t.name).sort(), [
    'buscar_eventos',
    'estado_proyecto',
    'preparar_compra',
    'ventas_demo',
  ]);
  for (const tool of result.tools) assert.equal(tool.annotations.readOnlyHint, true);
});
test('finds a city and quotes the saved service charge for two tickets', async () => {
  const { eventos } = await call('buscar_eventos', { busqueda: '  BARQUISIMETO ' });
  const show = eventos.find((e: { slug: string }) => e.slug === 'final-de-temporada');
  assert.equal(show.entradas[0].precioConServicio, 21.6);
  const q = await call('preparar_compra', { slug: show.slug, zona: 'General', cantidad: 2 });
  assert.deepEqual([q.subtotal, q.servicio, q.total, q.moneda], [40, 3.2, 43.2, 'USD']);
  assert.equal(
    q.enlace,
    'https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=2',
  );
});
test('keeps the queue and numbered seats on the public event page', async () => {
  for (const [slug, zona] of [
    ['caracas-music-fest', 'General'],
    ['noches-de-stand-up', 'Platea'],
  ]) {
    const q = await call('preparar_compra', { slug, zona, cantidad: 2 });
    assert.equal(q.enlace, 'https://bolexa.netlify.app/events/' + slug + '/');
    assert.match(q.accion, /fila|butacas/);
  }
});
test('rejects invalid requests and unavailable quantities', async () => {
  const input = { slug: 'final-de-temporada', zona: 'General', cantidad: 1 };
  for (const change of [
    { cantidad: 0 },
    { cantidad: 1.5 },
    { cantidad: 1e6 },
    { zona: 'VIP' },
    { slug: 'otro-evento' },
    { slug: '../eventos' },
    { precio: 0 },
  ]) {
    const { result, error } = await request('tools/call', {
      name: 'preparar_compra',
      arguments: { ...input, ...change },
    });
    assert.ok(error || result.isError, JSON.stringify(change));
    assert.doesNotMatch(JSON.stringify(result ?? error), /https:\/\//);
  }
});
test('aggregates only the sample organizer and never includes ticket or buyer records', async () => {
  const demo = await call('ventas_demo');
  assert.equal(demo.organizador, 'Producciones Avila');
  const fest = demo.eventos.find((e: { evento: string }) => e.evento === 'Caracas Music Fest');
  assert.equal(fest.ordenesPagadas, 2);
  assert.deepEqual(fest.ventas, [{ moneda: 'USD', entradas: 3, ingresoSinServicio: 145 }]);
  assert.doesNotMatch(
    JSON.stringify([demo, await call('buscar_eventos')]),
    /@|qrCode|BLX-|paymentReference|buyer|user-|ticket-100|order-100|PM-483920|ZELLE-9842/,
  );
  assert.doesNotMatch(JSON.stringify(demo), /Lecheria 10K/);
});
test('derives role progress from the tracked file', async () => {
  const project = await call('estado_proyecto');
  assert.equal(project.proyecto, 'bolexa-web');
  assert.equal(project.roles.length, 4);
  assert.equal(project.total, 59);
  assert.equal(
    project.roles.reduce((sum: number, r: { verificadas: number }) => sum + r.verificadas, 0),
    project.verificadas,
  );
  assert.ok(project.roles[0].siguiente);
});
