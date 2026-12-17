// Comprueba que las dependencias se instalaron y cargan (no llama a la API).
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import { query } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";

console.log("@anthropic-ai/sdk:", typeof Anthropic === "function" ? "OK" : "FALLO");
console.log("@anthropic-ai/claude-agent-sdk:", typeof query === "function" ? "OK" : "FALLO");
console.log("zod:", z.string().safeParse("hola").success ? "OK" : "FALLO");
const { createAdminApiClient } = await import("@shopify/admin-api-client");
console.log("@shopify/admin-api-client:", typeof createAdminApiClient === "function" ? "OK" : "FALLO");
