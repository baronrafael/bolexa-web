# Bolexa para asistentes · MCP local

El asistente puede sugerir eventos, calcular el total de una selección y dar el enlace oficial. Las cuatro consultas son de solo lectura y trabajan con datos ficticios o con la documentación del proyecto. El proceso no ve sesiones, compras de este navegador, archivos arbitrarios ni secretos. Tampoco publica un servicio HTTP en Netlify.

## Arranque

Desde la raíz del repositorio, usa Node con la versión de `.nvmrc` y ejecuta `npm ci` si aún no tienes las dependencias. Comprueba la integración con `npm run test:mcp`. El [servidor de MCP](https://ts.sdk.modelcontextprotocol.io/v2/get-started/first-server) se comunica por entrada y salida estándar. Con `npm run --silent mcp` quedará esperando mensajes del cliente.

Para usarlo desde Codex, esta es una configuración de ejemplo en Windows. Ajusta la ruta si mueves el proyecto. El cliente inicia el proceso a demanda.

```toml
[mcp_servers.bolexa]
command = "node"
args = ["--import", "tsx", "tools/bolexa-mcp/server.mts"]
cwd = "D:/Development/Bolexa/bolexa-web"
```

## Qué se le puede pedir

| Petición                                               | Herramienta y entrada                                                               | Qué devuelve                                                                                                                                         |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| ¿Qué se presenta en Caracas?                           | `buscar_eventos` con `{"busqueda":"Caracas"}`                                       | Eventos en venta, fecha local, lugar, zonas con disponibilidad, precios con servicio y enlaces. Sin filtro devuelve el catálogo en venta.            |
| ¿Cuánto cuestan dos Generales para Final de Temporada? | `preparar_compra` con `{"slug":"final-de-temporada","zona":"General","cantidad":2}` | USD 40,00 más USD 3,20 de servicio. [Revisar por USD 43,20 en Bolexa](https://bolexa.netlify.app/checkout/event-final-temporada?tt-final-general=2). |
| ¿Cuánto vendió Producciones Avila por evento?          | `ventas_demo` con `{}`                                                              | Órdenes pagadas, entradas e ingresos por moneda sin servicio, limitados a este organizador ficticio.                                                 |
| ¿Qué pantalla de comprador falta revisar?              | `estado_proyecto` con `{}`                                                          | Versiones de Angular y Node, avance y primera casilla abierta de cada rol en el [recorrido](../../docs/recorrido-por-rol.md).                        |

El catálogo y las ventas se calculan a partir de los datos iniciales de la demo. Cambiar de rol o simular compras en la web no modifica esos datos. Una cotización no garantiza disponibilidad.

Para Caracas Music Fest, el enlace abre el evento y se respeta la fila. Para las zonas numeradas de Noches de Stand Up, el comprador elige sus asientos en el plano. Solo las zonas sin fila ni butacas numeradas permiten continuar con la cantidad precargada. El usuario revisa el importe y confirma en la web. El servidor local carece de operaciones para reservar, pagar, emitir o consultar credenciales de acceso.

Consulta el [diseño para compras y verificación bancaria](../../docs/pagos-y-mcp.md) antes de añadir permisos de escritura.
