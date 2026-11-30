import { Ratelimit } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

/**
 * Dos límites para no pasar la cuota gratuita de OpenRouter (≈50 peticiones/día a modelos :free):
 *  - por IP: PER_IP mensajes por hora (ventana deslizante);
 *  - global: CHAT_DAILY_LIMIT llamadas al modelo por día (UTC), compartido por todos los visitantes.
 * Con UPSTASH_REDIS_REST_URL/TOKEN usa Redis (gratis, compartido entre instancias); si no, memoria
 * del proceso (sirve en local y como respaldo, pero cada instancia de Vercel cuenta por separado).
 */
const PER_IP = 10;
const WINDOW_MS = 60 * 60 * 1000;
export const DAILY_LIMIT = Math.max(1, Number(process.env.CHAT_DAILY_LIMIT) || 45);

const redis = process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN ? Redis.fromEnv() : null;
const ipLimiter = redis ? new Ratelimit({ redis, limiter: Ratelimit.slidingWindow(PER_IP, "1 h"), prefix: "chat:ip" }) : null;

const memIp = new Map<string, number[]>();
const memDay = { day: "", count: 0 };

const today = () => new Date().toISOString().slice(0, 10);

/** true si la IP todavía puede enviar un mensaje (y lo cuenta). */
export async function allowIp(ip: string): Promise<boolean> {
  if (ipLimiter) return (await ipLimiter.limit(ip)).success;
  const now = Date.now();
  const hits = (memIp.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  if (hits.length >= PER_IP) {
    memIp.set(ip, hits);
    return false;
  }
  hits.push(now);
  memIp.set(ip, hits);
  if (memIp.size > 5000) memIp.clear(); // tope de memoria ante abuso
  return true;
}

/** true si queda cuota diaria global para llamar al modelo (y la consume). */
export async function allowDaily(): Promise<boolean> {
  const day = today();
  if (redis) {
    const key = `chat:day:${day}`;
    const n = await redis.incr(key);
    if (n === 1) await redis.expire(key, 60 * 60 * 48);
    return n <= DAILY_LIMIT;
  }
  if (memDay.day !== day) Object.assign(memDay, { day, count: 0 });
  memDay.count += 1;
  return memDay.count <= DAILY_LIMIT;
}

export function clientIp(req: Request): string {
  return req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "unknown";
}
