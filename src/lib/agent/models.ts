/**
 * Solo modelos GRATUITOS. Es una regla del proyecto ($0), así que se impone en el código y no
 * depende de la configuración:
 *  - de OPENROUTER_MODEL / OPENROUTER_FALLBACK_MODELS solo se aceptan IDs que terminan en ":free"
 *    (cualquier otro se descarta y se registra);
 *  - la lista por defecto siempre se agrega al final, así que nunca queda vacía;
 *  - cada petición le pide a OpenRouter precio máximo 0 (si una ruta cobrara, se rechaza).
 * La ruta prueba los modelos en orden y pasa al siguiente si uno falla (ver app/api/chat/route.ts).
 * Lista actual de modelos gratuitos: https://openrouter.ai/models?max_price=0
 */
// Medido el 2026-12-01: Gemma suele estar saturada (429, falla rápido); los Nemotron 3.5 y ERNIE
// responden en 1–4 s. Nemotron 3 Ultra quedó fuera: se colgaba sin devolver nada.
export const DEFAULT_FREE_MODELS = [
  "google/gemma-4-31b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "baidu/ernie-5.5-flash-preview:free",
  "nvidia/nemotron-3.5-lightning:free",
  "google/gemma-4-26b-a4b-it:free",
];
const MAX_ATTEMPTS = 5;
let warned = false;

export const isFree = (id: string) => /^[\w.-]+\/[\w.:-]+:free$/.test(id);

export function freeModels(env: Record<string, string | undefined> = process.env): string[] {
  const requested = [env.OPENROUTER_MODEL, ...(env.OPENROUTER_FALLBACK_MODELS ?? "").split(",")].map((m) => m?.trim()).filter((m): m is string => !!m);
  const rejected = requested.filter((m) => !isFree(m));
  if (rejected.length && !warned) {
    warned = true;
    console.warn("[chat] modelos NO gratuitos ignorados:", rejected.join(", "));
  }
  return [...new Set([...requested.filter(isFree), ...DEFAULT_FREE_MODELS])].slice(0, MAX_ATTEMPTS);
}

/** Preferencias de ruta en OpenRouter: precio máximo 0 por token y por petición. */
export const FREE_ONLY_ROUTING = {
  provider: { max_price: { prompt: 0, completion: 0, request: 0 } },
  // sin razonamiento: con él, los Nemotron gastaban todo el presupuesto de tokens pensando y
  // terminaban sin respuesta (finishReason "length"). Así responden en ~1 s.
  reasoning: { enabled: false },
};
