// Herramientas del agente. Todas son de SOLO LECTURA: el agente no puede modificar la tienda.
import { betaZodTool } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { shopifyQuery } from "./shopify.js";

// Devuelve el resultado como JSON, o el error como texto para que el agente pueda explicarlo.
async function run(query: string, variables?: Record<string, unknown>): Promise<string> {
  try {
    return JSON.stringify(await shopifyQuery(query, variables));
  } catch (err) {
    return `ERROR: ${err instanceof Error ? err.message : String(err)}`;
  }
}

export const getShopInfo = betaZodTool({
  name: "get_shop_info",
  description: "Devuelve los datos básicos de la tienda: nombre, dominio y moneda.",
  inputSchema: z.object({}),
  run: () =>
    run(`{
      shop { name myshopifyDomain currencyCode primaryDomain { url } }
    }`),
});

export const searchProducts = betaZodTool({
  name: "search_products",
  description:
    "Busca productos de la tienda con sus variantes, precios e inventario. " +
    "`query` usa la sintaxis de búsqueda de Shopify, por ejemplo: `title:camiseta`, `status:active`, " +
    "`vendor:Nike`, `inventory_total:<=5` (poco stock), `created_at:>2026-01-01`. Vacío = todos.",
  inputSchema: z.object({
    query: z.string().optional().describe("Filtro con la sintaxis de búsqueda de Shopify"),
    first: z.number().int().min(1).max(50).optional().describe("Cuántos productos devolver (por defecto 10)"),
  }),
  run: ({ query, first }) =>
    run(
      `query ($first: Int!, $query: String) {
        products(first: $first, query: $query, sortKey: UPDATED_AT, reverse: true) {
          nodes {
            id title status vendor productType totalInventory
            variants(first: 10) { nodes { title sku price inventoryQuantity } }
          }
        }
      }`,
      { first: first ?? 10, query: query || null },
    ),
});

export const listOrders = betaZodTool({
  name: "list_orders",
  description:
    "Lista los pedidos más recientes con su estado de pago, envío, total y productos. " +
    "`query` usa la sintaxis de búsqueda de Shopify, por ejemplo: `created_at:>=2026-12-01`, " +
    "`financial_status:paid`, `fulfillment_status:unfulfilled`, `name:#1001`. Vacío = todos.",
  inputSchema: z.object({
    query: z.string().optional().describe("Filtro con la sintaxis de búsqueda de Shopify"),
    first: z.number().int().min(1).max(50).optional().describe("Cuántos pedidos devolver (por defecto 10)"),
  }),
  run: ({ query, first }) =>
    run(
      `query ($first: Int!, $query: String) {
        orders(first: $first, query: $query, sortKey: CREATED_AT, reverse: true) {
          nodes {
            name createdAt displayFinancialStatus displayFulfillmentStatus
            totalPriceSet { shopMoney { amount currencyCode } }
            lineItems(first: 10) { nodes { title quantity } }
          }
        }
      }`,
      { first: first ?? 10, query: query || null },
    ),
});

export const tools = [getShopInfo, searchProducts, listOrders];
