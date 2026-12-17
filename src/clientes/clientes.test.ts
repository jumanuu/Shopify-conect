// Pruebas con respuestas simuladas: no usan internet ni tus claves.
//   npx tsx --test src/clientes/clientes.test.ts
import assert from "node:assert/strict";
import { test } from "node:test";
import { consultarPedido } from "./pedidos.js";
import { buscarProductos } from "./productos.js";

function simular(datos: unknown) {
  const llamadas: Record<string, unknown>[] = [];
  const consultar = async <T>(_query: string, variables: Record<string, unknown> = {}): Promise<T> => {
    llamadas.push(variables);
    return datos as T;
  };
  return { consultar, llamadas };
}

const PEDIDO = {
  orders: {
    nodes: [
      {
        name: "#1001",
        email: "Ana@Ejemplo.com",
        createdAt: "2026-12-01T00:00:00Z",
        cancelledAt: null,
        displayFulfillmentStatus: "FULFILLED",
        lineItems: { nodes: [{ title: "Lámpara", quantity: 2 }] },
        fulfillments: [
          {
            displayStatus: "IN_TRANSIT",
            estimatedDeliveryAt: null,
            trackingInfo: [{ company: "USPS", number: "9400", url: "https://ejemplo.com/9400" }],
          },
        ],
      },
    ],
  },
};

test("entrega el pedido si coinciden número y email, sin exponer el email", async () => {
  const p = await consultarPedido({ numero: "#1001", email: " ana@ejemplo.com " }, simular(PEDIDO).consultar);
  assert.ok(p.encontrado);
  assert.equal(p.envios[0]!.tracking[0]!.numero, "9400");
  assert.ok(!JSON.stringify(p).toLowerCase().includes("ana@"));
});

test("email equivocado y pedido inexistente dan la misma respuesta", async () => {
  const { consultar } = simular(PEDIDO);
  const otroEmail = await consultarPedido({ numero: "1001", email: "otro@ejemplo.com" }, consultar);
  const noExiste = await consultarPedido({ numero: "9999", email: "ana@ejemplo.com" }, consultar);
  assert.equal(otroEmail.encontrado, false);
  assert.deepEqual(otroEmail, noExiste);
});

test("un número de pedido manipulado no llega a Shopify", async () => {
  const s = simular(PEDIDO);
  const p = await consultarPedido({ numero: '1001" OR name:*', email: "ana@ejemplo.com" }, s.consultar);
  assert.equal(p.encontrado, false);
  assert.equal(s.llamadas.length, 0);
});

test("el texto del cliente no puede cambiar los filtros de productos", async () => {
  const s = simular({ shop: { currencyCode: "USD" }, products: { nodes: [] } });
  await buscarProductos('Lámpara" OR status:draft (x)', 5, s.consultar);
  assert.equal(s.llamadas[0]!.busqueda, "lámpara or status draft x status:active published_status:published");
});
