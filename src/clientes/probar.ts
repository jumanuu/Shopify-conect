// Prueba las consultas para clientes con tu tienda. Solo lee; no cambia nada.
//   npx tsx src/clientes/probar.ts productos camiseta
//   npx tsx src/clientes/probar.ts pedido 1001 cliente@ejemplo.com
import "dotenv/config";
import { consultarPedido } from "./pedidos.js";
import { buscarProductos } from "./productos.js";

const [comando, ...args] = process.argv.slice(2);

try {
  if (comando === "productos") {
    console.dir(await buscarProductos(args.join(" ")), { depth: null });
  } else if (comando === "pedido" && args[0] && args[1]) {
    console.dir(await consultarPedido({ numero: args[0], email: args[1] }), { depth: null });
  } else {
    console.log("Uso:\n  npx tsx src/clientes/probar.ts productos <texto>\n  npx tsx src/clientes/probar.ts pedido <numero> <email>");
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
