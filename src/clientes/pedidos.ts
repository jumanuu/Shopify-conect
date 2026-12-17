// Consulta de pedidos apta para clientes: cada persona solo ve el suyo.
import { shopifyQuery } from "../shopify.js";

type Consultar = <T>(query: string, variables?: Record<string, unknown>) => Promise<T>;

export const CONSULTA_PEDIDO = `
  query ConsultarPedido($busqueda: String!) {
    orders(first: 5, query: $busqueda) {
      nodes {
        name
        email
        createdAt
        cancelledAt
        displayFulfillmentStatus
        lineItems(first: 20) { nodes { title quantity } }
        fulfillments(first: 10) {
          displayStatus
          estimatedDeliveryAt
          trackingInfo { company number url }
        }
      }
    }
  }
`;

interface RespuestaPedidos {
  orders: {
    nodes: {
      name: string;
      email: string | null;
      createdAt: string;
      cancelledAt: string | null;
      displayFulfillmentStatus: string;
      lineItems: { nodes: { title: string; quantity: number }[] };
      fulfillments: {
        displayStatus: string | null;
        estimatedDeliveryAt: string | null;
        trackingInfo: { company: string | null; number: string | null; url: string | null }[];
      }[];
    }[];
  };
}

export type ResultadoPedido =
  | { encontrado: false; mensaje: string }
  | {
      encontrado: true;
      numero: string;
      fecha: string;
      cancelado: boolean;
      estado: string;
      productos: { nombre: string; cantidad: number }[];
      envios: {
        estado: string | null;
        entregaEstimada: string | null;
        tracking: { empresa: string | null; numero: string | null; url: string | null }[];
      }[];
    };

// Un solo mensaje para "no existe" y "el email no coincide": no revela qué pedidos existen.
const NO_ENCONTRADO = {
  encontrado: false,
  mensaje: "No encontramos un pedido con ese número y ese email.",
} as const;

const normalizar = (s: string) => s.trim().toLowerCase();

/** Exige número y email. Devuelve solo lo necesario: ni nombre, ni dirección, ni teléfono. */
export async function consultarPedido(
  { numero, email }: { numero: string; email: string },
  consultar: Consultar = shopifyQuery,
): Promise<ResultadoPedido> {
  const num = normalizar(numero).replace(/^#/, "");
  // El número va dentro de un filtro de búsqueda: solo se aceptan caracteres seguros.
  if (!/^[a-z0-9][a-z0-9-]{0,29}$/.test(num) || !email.includes("@")) return NO_ENCONTRADO;

  const datos = await consultar<RespuestaPedidos>(CONSULTA_PEDIDO, { busqueda: `name:"${num}"` });
  const pedido = datos.orders.nodes.find(
    (p) => normalizar(p.name).replace(/^#/, "") === num && p.email !== null && normalizar(p.email) === normalizar(email),
  );
  if (!pedido) return NO_ENCONTRADO;

  return {
    encontrado: true,
    numero: pedido.name,
    fecha: pedido.createdAt,
    cancelado: pedido.cancelledAt !== null,
    estado: pedido.displayFulfillmentStatus,
    productos: pedido.lineItems.nodes.map((i) => ({ nombre: i.title, cantidad: i.quantity })),
    envios: pedido.fulfillments.map((f) => ({
      estado: f.displayStatus,
      entregaEstimada: f.estimatedDeliveryAt,
      tracking: f.trackingInfo.map((t) => ({ empresa: t.company, numero: t.number, url: t.url })),
    })),
  };
}
