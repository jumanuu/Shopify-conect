// Conexión con la Admin API de Shopify (GraphQL).
//
// Admite dos formas de autenticarse:
//  1. SHOPIFY_ACCESS_TOKEN: un token de Admin API que ya tienes
//     (app personalizada antigua "shpat_..." o un token offline obtenido por OAuth).
//  2. SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET: una app creada en el Dev Dashboard.
//     Se pide un token con el "client credentials grant" y se renueva solo cuando caduca.
import { createAdminApiClient } from "@shopify/admin-api-client";

type AdminClient = ReturnType<typeof createAdminApiClient>;

const storeDomain = process.env.SHOPIFY_STORE_DOMAIN;
const apiVersion = process.env.SHOPIFY_API_VERSION || "2026-10";

let cached: { client: AdminClient; expiresAt: number } | undefined;

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable de entorno ${name} (revisa tu archivo .env)`);
  return value;
}

async function fetchClientCredentialsToken(): Promise<{ token: string; expiresAt: number }> {
  const res = await fetch(`https://${storeDomain}/admin/oauth/access_token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: requireEnv("SHOPIFY_CLIENT_ID"),
      client_secret: requireEnv("SHOPIFY_CLIENT_SECRET"),
    }),
  });
  if (!res.ok) {
    throw new Error(`Shopify rechazó la petición de token (${res.status}): ${await res.text()}`);
  }
  const body = (await res.json()) as { access_token: string; expires_in?: number };
  const lifetimeMs = (body.expires_in ?? 86_400) * 1000;
  // Renovar 5 minutos antes de que caduque.
  return { token: body.access_token, expiresAt: Date.now() + lifetimeMs - 5 * 60_000 };
}

async function getClient(): Promise<AdminClient> {
  if (cached && Date.now() < cached.expiresAt) return cached.client;
  requireEnv("SHOPIFY_STORE_DOMAIN");

  let accessToken = process.env.SHOPIFY_ACCESS_TOKEN;
  let expiresAt = Number.POSITIVE_INFINITY;
  if (!accessToken) {
    if (!process.env.SHOPIFY_CLIENT_ID) {
      throw new Error("Configura SHOPIFY_ACCESS_TOKEN, o bien SHOPIFY_CLIENT_ID y SHOPIFY_CLIENT_SECRET, en .env");
    }
    ({ token: accessToken, expiresAt } = await fetchClientCredentialsToken());
  }

  const client = createAdminApiClient({ storeDomain: storeDomain!, apiVersion, accessToken });
  cached = { client, expiresAt };
  return client;
}

/** Ejecuta una consulta GraphQL contra la Admin API y devuelve `data` o lanza un error legible. */
export async function shopifyQuery<T = unknown>(query: string, variables?: Record<string, unknown>): Promise<T> {
  const client = await getClient();
  const { data, errors } = await client.request(query, { variables });
  if (errors) {
    const detail = errors.graphQLErrors?.map((e) => e.message).join("; ") || errors.message;
    throw new Error(`Error de Shopify: ${detail}`);
  }
  return data as T;
}
