// Búsqueda de productos apta para clientes: sin borradores ni cantidades de inventario.
import { shopifyQuery } from "../shopify.js";

type Consultar = <T>(query: string, variables?: Record<string, unknown>) => Promise<T>;

export const CONSULTA_PRODUCTOS = `
  query BuscarProductos($busqueda: String!, $limite: Int!) {
    shop { currencyCode }
    products(first: $limite, query: $busqueda, sortKey: RELEVANCE) {
      nodes {
        title
        description(truncateAt: 300)
        onlineStoreUrl
        variants(first: 20) {
          nodes { title price availableForSale }
        }
      }
    }
  }
`;

interface RespuestaProductos {
  shop: { currencyCode: string };
  products: {
    nodes: {
      title: string;
      description: string;
      onlineStoreUrl: string | null;
      variants: { nodes: { title: string; price: string; availableForSale: boolean }[] };
    }[];
  };
}

export interface Producto {
  nombre: string;
  descripcion: string;
  url: string | null;
  variantes: { nombre: string; precio: string; moneda: string; disponible: boolean }[];
}

/** Deja solo letras, números y espacios: el texto del cliente no puede alterar los filtros de búsqueda. */
export function limpiarTexto(texto: string): string {
  return texto
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim()
    .slice(0, 100);
}

export async function buscarProductos(
  texto: string,
  limite = 5,
  consultar: Consultar = shopifyQuery,
): Promise<Producto[]> {
  // Solo productos activos y publicados: los borradores no se muestran al cliente.
  const busqueda = `${limpiarTexto(texto)} status:active published_status:published`.trim();
  const datos = await consultar<RespuestaProductos>(CONSULTA_PRODUCTOS, {
    busqueda,
    limite: Math.min(Math.max(Math.trunc(limite), 1), 10),
  });

  return datos.products.nodes.map((p) => ({
    nombre: p.title,
    descripcion: p.description,
    url: p.onlineStoreUrl,
    variantes: p.variants.nodes.map((v) => ({
      nombre: v.title,
      precio: v.price,
      moneda: datos.shop.currencyCode,
      disponible: v.availableForSale,
    })),
  }));
}
