import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import {
  convertToModelMessages,
  createUIMessageStream,
  createUIMessageStreamResponse,
  streamText,
  toUIMessageStream,
  type LanguageModel,
  type UIMessage,
} from "ai";
import { z } from "zod";
import { cachedAnswer } from "@/lib/agent/faq";
import { search } from "@/lib/agent/knowledge";
import { systemPrompt, type ToolMode } from "@/lib/agent/prompt";
import { TOOLS } from "@/lib/agent/tools";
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

function model(): LanguageModel | null {
  if (process.env.CHAT_MOCK === "1") return null; // ver mockModel()
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) return null;
  const primary = process.env.OPENROUTER_MODEL || "google/gemma-4-31b-it:free";
  const fallbacks = (process.env.OPENROUTER_FALLBACK_MODELS ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter((m) => m && m !== primary);
  const openrouter = createOpenRouter({ apiKey, appName: "Portfolio assistant" });
  // `models`: OpenRouter prueba el siguiente si el principal no está disponible (en la misma petición)
  return openrouter(primary, fallbacks.length ? { extraBody: { models: [primary, ...fallbacks] } } : undefined);
}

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

  const real = model();
  if (!real && process.env.CHAT_MOCK !== "1") return fail(503, "not_configured");
  if (!(await allowDaily())) return fail(429, "daily_quota");

  // recuperación: la pregunta actual + la anterior del usuario (para preguntas de seguimiento)
  const previous = messages.filter((m) => m.role === "user").at(-2)?.parts.map((p) => p.text).join(" ") ?? "";
  const chunks = search(`${question} ${question} ${previous}`, 6);

  const mode: ToolMode = process.env.CHAT_TOOL_MODE === "text" ? "text" : "tools";
  const result = streamText({
    model: real ?? (await mockModel(chunks.map((c) => c.title), question)),
    system: systemPrompt(chunks, mode),
    // sin `execute`: la tool call llega al navegador y el stream termina ahí (no hay segunda vuelta = sin cuota extra)
    ...(mode === "tools" ? { tools: TOOLS } : {}),
    messages: await convertToModelMessages(messages),
    temperature: 0.2,
    maxOutputTokens: 500,
    abortSignal: req.signal,
  });
  return createUIMessageStreamResponse({
    stream: toUIMessageStream({
      stream: result.stream,
      onError: (error) => {
        console.error("[chat]", error instanceof Error ? error.message : error);
        return "upstream_error";
      },
    }),
  });
}
