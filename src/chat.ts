// Bucle de chat en la terminal, compartido por los agentes (tienda y clientes).
import "dotenv/config";
import Anthropic from "@anthropic-ai/sdk";
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

type ToolRunnerParams = Anthropic.Beta.Messages.BetaToolRunnerParams;

export interface ConfigAgente {
  titulo: string;
  system: string;
  tools: ToolRunnerParams["tools"];
}

export async function iniciarChat({ titulo, system, tools }: ConfigAgente): Promise<void> {
  const client = new Anthropic(); // usa ANTHROPIC_API_KEY o tu sesión de `ant auth login`
  let history: Anthropic.Beta.Messages.BetaMessageParam[] = [];

  async function ask(question: string): Promise<string> {
    const runner = client.beta.messages.toolRunner({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      thinking: { type: "adaptive" },
      output_config: { effort: "medium" },
      // Si el modelo rechaza la petición, Anthropic la reintenta con otro modelo adecuado.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      max_iterations: 15,
      system,
      tools,
      messages: [...history, { role: "user", content: question }],
    });

    const final = await runner.runUntilDone();

    // Guardar toda la conversación (incluidas las llamadas a herramientas) para el siguiente turno.
    history = [...runner.params.messages];
    if (history.at(-1)?.role !== "assistant") {
      history.push({ role: "assistant", content: final.content });
    }

    if (final.stop_reason === "refusal") {
      return "(El modelo no pudo responder a esta petición.)";
    }
    const text = final.content
      .filter((b): b is Anthropic.Beta.Messages.BetaTextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n");
    return text || "(Sin respuesta de texto.)";
  }

  const rl = readline.createInterface({ input, output });
  console.log(`${titulo} listo. Escribe tu pregunta (o 'salir').\n`);
  rl.setPrompt("Tú: ");
  rl.prompt();
  // El iterador guarda las líneas que llegan mientras el agente responde y termina al cerrarse la entrada.
  for await (const line of rl) {
    const question = line.trim();
    if (!question) {
      rl.prompt();
      continue;
    }
    if (["salir", "exit", "quit"].includes(question.toLowerCase())) break;
    try {
      console.log(`\nAgente: ${await ask(question)}\n`);
    } catch (err) {
      const noCredentials = err instanceof Error && err.message.includes("Could not resolve authentication method");
      if (err instanceof Anthropic.AuthenticationError || noCredentials) {
        console.error("\nNo hay credenciales válidas de Anthropic. Ejecuta `ant auth login` o pon ANTHROPIC_API_KEY en .env.\n");
      } else if (err instanceof Anthropic.RateLimitError) {
        console.error("\nLímite de uso alcanzado; espera un momento y vuelve a intentarlo.\n");
      } else if (err instanceof Anthropic.APIError) {
        console.error(`\nError de la API de Anthropic (${err.status}): ${err.message}\n`);
      } else {
        console.error(`\nError: ${err instanceof Error ? err.message : String(err)}\n`);
      }
    }
    rl.prompt();
  }
  rl.close();
}
