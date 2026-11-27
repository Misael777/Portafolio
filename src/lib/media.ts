import { z } from "zod";
import raw from "@/content/media.json";
import { profile, type Project } from "@/lib/profile";

/** Manifiesto generado por `npm run media` (scripts/optimize-media.mjs). No se edita a mano. */
const Localized = z.object({ es: z.string(), en: z.string() });
const Base = { id: z.string(), src: z.string().startsWith("/media/"), width: z.number(), height: z.number(), alt: Localized };
const MediaItem = z.discriminatedUnion("type", [
  z.object({ ...Base, type: z.literal("image"), srcSet: z.array(z.object({ src: z.string(), width: z.number() })) }),
  z.object({ ...Base, type: z.literal("video"), poster: z.string(), duration: z.number() }),
]);
export type MediaItem = z.infer<typeof MediaItem>;

const manifest = z.record(z.string(), z.array(MediaItem)).parse(raw);

const projectIds = new Set(profile.projects.map((p) => p.id));
for (const id of Object.keys(manifest)) {
  if (!projectIds.has(id)) throw new Error(`media.json: la carpeta "${id}" no coincide con ningún proyecto de profile.json`);
}

/** Media de un proyecto. Los proyectos bajo NDA nunca muestran media, aunque exista. */
export function mediaFor(project: Project): MediaItem[] {
  if (project.nda) return [];
  return manifest[project.id] ?? [];
}

export function srcSetOf(item: Extract<MediaItem, { type: "image" }>) {
  return item.srcSet.map((s) => `${s.src} ${s.width}w`).join(", ");
}
