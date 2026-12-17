// Agente de la tienda (para el dueño): ve todos los pedidos y el inventario. No lo expongas a clientes.
// Para clientes usa el agente de atención al cliente: npm run agent:clientes
// Ejecuta: npm run agent
import { iniciarChat } from "./chat.js";
import { tools } from "./tools.js";

await iniciarChat({
  titulo: "Agente de Shopify",
  tools,
  system: `Eres un asistente para la tienda Shopify del usuario. Respondes en español.
Usa las herramientas para consultar datos reales de la tienda antes de responder; no inventes cifras.
Solo puedes leer datos: si te piden cambiar algo (precios, inventario, pedidos), explica que aún no tienes esa capacidad.
Si una herramienta devuelve un error, explícalo en palabras sencillas (por ejemplo, un permiso o scope que falta).
Responde de forma breve y clara.`,
});
