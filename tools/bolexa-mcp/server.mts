import { McpServer } from '@modelcontextprotocol/server';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { z } from 'zod';
import { demoSales, quote, search, slugPattern } from './demo.mts';
import { progress } from './progress.mts';

const annotations = {
  readOnlyHint: true,
  destructiveHint: false,
  idempotentHint: true,
  openWorldHint: false,
};
const result = (data: Record<string, unknown>) => {
  const structuredContent = {
    fuente: 'Bolexa · datos iniciales de demostración, sin sincronización con el navegador',
    ...data,
  };
  return {
    content: [{ type: 'text' as const, text: JSON.stringify(structuredContent) }],
    structuredContent,
    isError: 'error' in data,
  };
};

serveStdio(() => {
  const server = new McpServer({ name: 'bolexa', version: '0.1.0' });
  server.registerTool(
    'buscar_eventos',
    {
      description:
        'Busca por evento, ciudad o lugar en la demo. Devuelve fechas, precios unitarios con servicio y enlaces oficiales.',
      inputSchema: z.strictObject({ busqueda: z.string().trim().max(120).optional() }),
      annotations,
    },
    ({ busqueda }) => result({ eventos: search(busqueda) }),
  );
  server.registerTool(
    'preparar_compra',
    {
      description:
        'Cotiza una zona de la demo. Devuelve el enlace oficial para continuar. La persona elige sus butacas, respeta la fila y confirma la compra en Bolexa. Sin reserva ni cobro.',
      inputSchema: z.strictObject({
        slug: z.string().max(100).regex(slugPattern),
        zona: z.string().trim().min(1).max(100),
        cantidad: z.number().int().positive(),
      }),
      annotations,
    },
    ({ slug, zona, cantidad }) => result(quote(slug, zona, cantidad)),
  );
  server.registerTool(
    'ventas_demo',
    {
      description:
        'Consulta las ventas ficticias iniciales de Producciones Avila, agrupadas por evento y moneda. Excluye el cargo por servicio.',
      inputSchema: z.strictObject({}),
      annotations,
    },
    () => result(demoSales()),
  );
  server.registerTool(
    'estado_proyecto',
    {
      description:
        'Versiones técnicas del proyecto local, avance de la revisión por rol y próxima vista pendiente de cada rol.',
      inputSchema: z.strictObject({}),
      annotations,
    },
    () => result({ ...progress(), fuente: 'Bolexa · package.json y docs/recorrido-por-rol.md' }),
  );
  return server;
});
