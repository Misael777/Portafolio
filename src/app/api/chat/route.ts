import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type ModelMessage,
  type UIMessage,
  type UIMessageChunk,
} from "ai";
import { z } from "zod";
import { cachedAnswer } from "@/lib/agent/faq";
import { search } from "@/lib/agent/knowledge";
import { systemPrompt, type ToolMode } from "@/lib/agent/prompt";
import { FREE_ONLY_ROUTING, freeModels } from "@/lib/agent/models";
import { pageTools } from "@/lib/agent/tools";
import { allowDaily, allowIp, clientIp } from "@/lib/agent/ratelimit";

/**
 * Chat del portafolio. La API key de OpenRouter vive solo en variables de entorno del servidor
 * (OPENROUTER_API_KEY en Vercel / .env.local); nunca llega al cliente.
 *
 * Errores con JSON { code }: el cliente los traduce. 400 bad_request | too_long, 403 forbidden,
 * 429 rate_limited | daily_quota, 503 not_configured.
 */
const MAX_CHARS = 500;
const MAX_HISTORY = 10;

const Body = z.object({
  messages: z
    .array(
      z.object({
        id: z.string().max(100).optional(),
        role: z.enum(["user", "assistant"]),
        parts: z.array(z.looseObject({ type: z.string(), text: z.string().optional() })).max(50),
      }),
    )
    .min(1)
    .max(60),
});

const fail = (status: number, code: string) => Response.json({ code }, { status });

/** Modelos gratuitos en orden de preferencia (ver lib/agent/models.ts). null = sin API key. */
function freeModelChain(): { id: string; model: LanguageModel }[] | null {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;
  const openrouter = createOpenRouter({ apiKey, appName: "Portfolio assistant" });
  return freeModels().map((id) => ({ id, model: openrouter(id, { extraBody: FREE_ONLY_ROUTING }) }));
}

// Preguntas que piden ver / abrir / ir a algo: solo entonces se ofrecen las tools (las demás siempre traen texto).
const NAV_INTENT =
  /\b(show|open|take me|go to|where|point|see|display|navigate|highlight|tour|3d|mu[eé]str|ens[eé][ñn]a|abr[ei]|ll[eé]v|ir a|d[oó]nde|ver |resalta|señal)/i;

/** Modelo simulado para pruebas (CHAT_MOCK=1): responde con los títulos recuperados, sin gastar cuota. */
async function mockModel(titles: string[], question: string): Promise<LanguageModel> {
  const { MockLanguageModelV4 } = await import("ai/test");
  const { simulateReadableStream } = await import("ai");
  let text = `[mock] Context: ${titles.join(" | ") || "none"}.`;
  // "invalid" -> bloque <tool> con un ID inexistente: el navegador debe ignorarlo sin romperse
  if (/\binvalid\b/i.test(question)) text += ' <tool>{"name":"highlight_project","args":{"project_id":"does-not-exist"}}</tool>';
  return new MockLanguageModelV4({
    doStream: async () => ({
      stream: simulateReadableStream({
        chunkDelayInMs: 15,
        chunks: [
          { type: "text-start", id: "t" },
          ...text.split(/(?<= )/).map((delta) => ({ type: "text-delta" as const, id: "t", delta })),
          { type: "text-end", id: "t" },
          // "muéstrame / show / 3D" -> una tool call, para probar el ejecutor del navegador en CI
          ...(/\b(show|muestra|mu[eé]strame|3d)\b/i.test(question)
            ? [{ type: "tool-call" as const, toolCallId: "mock-1", toolName: "open_modal", input: JSON.stringify({ project_id: "prosthesis", media_id: "prosthesis-3d" }) }]
            : []),
          {
            type: "finish",
            finishReason: { unified: "stop", raw: undefined },
            usage: {
              inputTokens: { total: 0, noCache: 0, cacheRead: undefined, cacheWrite: undefined },
              outputTokens: { total: 0, text: 0, reasoning: undefined },
            },
          },
        ],
      }),
    }),
  });
}

function streamCached(text: string) {
  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      writer.write({ type: "start" });
      writer.write({ type: "text-start", id: "faq" });
      for (const delta of text.split(/(?<= )/)) {
        writer.write({ type: "text-delta", id: "faq", delta });
        await new Promise((r) => setTimeout(r, 8)); // que se lea como el resto de respuestas
      }
      writer.write({ type: "text-end", id: "faq" });
      writer.write({ type: "finish" });
    },
  });
  return createUIMessageStreamResponse({ stream, headers: { "x-chat-cache": "hit" } });
}

export async function POST(req: Request) {
  // solo desde el propio sitio (evita que otras páginas gasten la cuota)
  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "forbidden");

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return fail(400, "bad_request");

  // solo texto; historial acotado
  const messages = parsed.data.messages
    .map((m) => ({
      id: m.id ?? crypto.randomUUID(),
      role: m.role,
      parts: m.parts.filter((p) => p.type === "text" && p.text?.trim()).map((p) => ({ type: "text" as const, text: p.text!.slice(0, 2000) })),
    }))
    .filter((m) => m.parts.length)
    .slice(-MAX_HISTORY) satisfies UIMessage[];
  const last = messages.at(-1);
  if (!last || last.role !== "user") return fail(400, "bad_request");
  const question = last.parts.map((p) => p.text).join(" ");
  if (question.length > MAX_CHARS) return fail(400, "too_long");

  // la evaluación (scripts/agent-eval.mjs) se salta el límite por IP con un token propio; la cuota diaria sí cuenta
  const evalToken = process.env.CHAT_EVAL_TOKEN;
  const isEval = !!evalToken && req.headers.get("x-eval-token") === evalToken;
  if (!isEval && !(await allowIp(clientIp(req)))) return fail(429, "rate_limited");

  const cached = cachedAnswer(question);
  if (cached) return streamCached(cached);

  const mock = process.env.CHAT_MOCK === "1";
  const chain = mock ? null : freeModelChain();
  if (!mock && !chain) return fail(503, "not_configured");
  if (!(await allowDaily())) return fail(429, "daily_quota");

  // recuperación: la pregunta actual + la anterior del usuario (para preguntas de seguimiento)
  const previous = messages.filter((m) => m.role === "user").at(-2)?.parts.map((p) => p.text).join(" ") ?? "";
  const chunks = search(`${question} ${question} ${previous}`, 6);

  const mode: ToolMode = process.env.CHAT_TOOL_MODE === "text" ? "text" : "tools";
  const wantsTools = mode === "tools" && NAV_INTENT.test(question);
  const modelMessages = await convertToModelMessages(messages);
  const attempts = mock ? [{ id: "mock", model: await mockModel(chunks.map((c) => c.title), question) }] : chain!;

  const run = (model: LanguageModel, signal: AbortSignal) =>
    toUIMessageStream({
      stream: streamText({
        model,
        system: systemPrompt(chunks, wantsTools || mode === "text" ? mode : "none"),
        // con modelo real: execute trivial + 2 pasos (acción y luego el texto). Simulado: 1 paso.
        ...(wantsTools ? { tools: pageTools(!mock), stopWhen: isStepCount(mock ? 1 : 2) } : {}),
        messages: modelMessages as ModelMessage[],
        temperature: 0.2,
        maxOutputTokens: 600,
        maxRetries: 0, // los reintentos son con OTRO modelo gratuito (abajo), no con el mismo
        abortSignal: signal,
      }).stream,
      sendReasoning: false, // el razonamiento interno del modelo no se muestra
      onError: (error) => {
        console.error("[chat]", error instanceof Error ? error.message.slice(0, 300) : error);
        return "upstream_error";
      },
    });

  return createUIMessageStreamResponse({ stream: await firstWorkingStream(attempts, run, req.signal) });
}

/** Tiempo máximo de un modelo para empezar a responder; después se corta y se prueba el siguiente. */
const FIRST_CONTENT_MS = 12_000;
/** Tope total de la búsqueda de un modelo que responda (el visitante no espera más que esto). */
const TOTAL_BUDGET_MS = 40_000;

/** Stream que solo informa un error: el cliente muestra "modelo ocupado, intenta de nuevo". */
const errorStream = () =>
  new ReadableStream<UIMessageChunk>({
    start(controller) {
      controller.enqueue({ type: "start" });
      controller.enqueue({ type: "error", errorText: "upstream_error" });
      controller.close();
    },
  });

/**
 * Reintentos con distintos modelos gratuitos: lee cada stream hasta su primer contenido útil.
 * Si antes de eso llega un error (429, proveedor caído…) o pasan FIRST_CONTENT_MS sin texto
 * (proveedor colgado), corta esa petición y prueba el siguiente. Una vez que empezó a
 * responder, el stream se entrega tal cual al visitante.
 */
async function firstWorkingStream(
  attempts: { id: string; model: LanguageModel }[],
  run: (m: LanguageModel, signal: AbortSignal) => ReadableStream<UIMessageChunk>,
  signal: AbortSignal,
): Promise<ReadableStream<UIMessageChunk>> {
  const started = Date.now();
  for (const [i, { id, model }] of attempts.entries()) {
    const left = TOTAL_BUDGET_MS - (Date.now() - started);
    if (left <= 0 || signal.aborted) break;
    const attempt = new AbortController();
    const reader = run(model, AbortSignal.any([signal, attempt.signal])).getReader();
    const buffered: UIMessageChunk[] = [];
    let failed = false;
    let answered = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<"timeout">((r) => (timer = setTimeout(() => r("timeout"), Math.min(FIRST_CONTENT_MS, left))));
    for (;;) {
      const next = await Promise.race([reader.read(), timeout]);
      if (next === "timeout") {
        console.warn(`[chat] ${id} no respondió en ${Math.round(Math.min(FIRST_CONTENT_MS, left) / 1000)} s`);
        attempt.abort();
        failed = true;
        break;
      }
      if (next.done) {
        // terminó sin texto ni acción (p. ej. gastó todos los tokens razonando): cuenta como fallo
        if (!answered) failed = true;
        break;
      }
      buffered.push(next.value);
      if (next.value.type === "error") {
        failed = true;
        break;
      }
      if (next.value.type === "text-delta" || next.value.type === "tool-input-available") {
        answered = true;
        break;
      }
    }
    clearTimeout(timer);
    if (failed) {
      void reader.cancel().catch(() => {});
      if (i === attempts.length - 1 || signal.aborted) break;
      console.warn(`[chat] ${id} falló; pruebo el siguiente modelo gratuito`);
      await new Promise((r) => setTimeout(r, 300));
      continue;
    }
    return new ReadableStream<UIMessageChunk>({
      start(controller) {
        for (const c of buffered) controller.enqueue(c);
        if (failed) controller.close();
      },
      async pull(controller) {
        const { done, value } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      },
      cancel: () => reader.cancel(),
    });
  }
  return errorStream();
}
