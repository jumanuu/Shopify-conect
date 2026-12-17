// Herramientas del agente de clientes. Envuelven las consultas seguras de pedidos.ts y productos.ts.
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { consultarPedido } from "./pedidos.js";
import { buscarProductos } from "./productos.js";

// Al cliente nunca se le muestran errores internos; el detalle queda en la consola del operador.
async function ejecutar(nombre: string, fn: () => Promise<unknown>): Promise<string> {
  try {
    return JSON.stringify(await fn());
  } catch (err) {
    console.error(`[${nombre}] ${err instanceof Error ? err.message : String(err)}`);
    return "ERROR: No se pudo consultar la tienda en este momento.";
  }
}

export const consultarPedidoTool = betaZodTool({
  name: "consultar_pedido",
  description:
    "Consulta el estado y el envío de UN pedido del cliente. Requiere el número de pedido y el email " +
    "con el que se hizo la compra, ambos dados por el cliente en esta conversación. " +
    "Si no coinciden, responde que no se encontró (no indica cuál de los dos falló).",
  inputSchema: z.object({
    numero: z.string().describe("Número de pedido, por ejemplo #1001 o 1001"),
    email: z.string().describe("Email que el cliente usó al comprar"),
  }),
  run: ({ numero, email }) => ejecutar("consultar_pedido", () => consultarPedido({ numero, email })),
});

export const buscarProductosTool = betaZodTool({
  name: "buscar_productos",
  description:
    "Busca productos publicados de la tienda por texto libre y devuelve nombre, descripción, enlace, " +
    "precio y si están disponibles. No muestra cantidades de inventario.",
  inputSchema: z.object({
    texto: z.string().describe("Lo que busca el cliente, por ejemplo 'camiseta azul'"),
    limite: z.number().int().min(1).max(10).optional().describe("Cuántos productos devolver (por defecto 5)"),
  }),
  run: ({ texto, limite }) => ejecutar("buscar_productos", () => buscarProductos(texto, limite ?? 5)),
});

export const herramientasClientes = [consultarPedidoTool, buscarProductosTool];
