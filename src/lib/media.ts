import { z } from "zod";
import raw from "@/content/media.json";
import rawModels from "@/content/models.json";
import { profile, type Project } from "@/lib/profile";

/** Manifiesto generado por `npm run media` (scripts/optimize-media.mjs). No se edita a mano. */
const Localized = z.object({ es: z.string(), en: z.string() });
const SrcSet = z.array(z.object({ src: z.string(), width: z.number() })).min(1);
const Base = { id: z.string(), src: z.string().startsWith("/media/"), width: z.number(), height: z.number(), alt: Localized };
const Image = z.object({ ...Base, type: z.literal("image"), srcSet: SrcSet });
const Video = z.object({
  ...Base,
  type: z.literal("video"),
  poster: z.string(),
  duration: z.number(),
  /** Subtítulos WebVTT por idioma (los copia `npm run media` desde <video>.en.vtt / <video>.es.vtt). */
  tracks: z.object({ en: z.string().endsWith(".vtt"), es: z.string().endsWith(".vtt") }).partial().optional(),
});

/** Modelos 3D (generados por `npm run cad`). `srcSet` es el póster: portada, miniatura y respaldo sin WebGL. */
const ModelPart = z.object({ category: z.string(), label: Localized, detail: Localized });
const Model = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  type: z.literal("model"),
  src: z.string().startsWith("/models/").endsWith(".glb"),
  width: z.number(),
  height: z.number(),
  srcSet: SrcSet,
  alt: Localized,
  parts: z.array(ModelPart),
});

export type MediaItem = z.infer<typeof Image> | z.infer<typeof Video> | z.infer<typeof Model>;
export type ModelItem = z.infer<typeof Model>;

const manifest = z.record(z.string(), z.array(z.discriminatedUnion("type", [Image, Video]))).parse(raw);
const models = z.record(z.string(), z.array(Model)).parse(rawModels);

const projectIds = new Set(profile.projects.map((p) => p.id));
for (const [file, data] of [["media.json", manifest], ["models.json", models]] as const) {
  for (const id of Object.keys(data)) {
    if (!projectIds.has(id)) throw new Error(`${file}: "${id}" no coincide con ningún proyecto de profile.json`);
  }
}
const mediaIds = Object.values({ ...manifest, ...models }).flat().map((m) => m.id);
for (const id of Object.values(models).flat().map((m) => m.id)) {
  if (mediaIds.filter((x) => x === id).length > 1) throw new Error(`models.json: id "${id}" repetido`);
}

/**
 * Media de un proyecto: primero los modelos 3D, luego imágenes y videos.
 * Los proyectos bajo NDA no muestran media, salvo la revisada y aprobada (`mediaCleared`).
 */
export function mediaFor(project: Project): MediaItem[] {
  if (project.nda && !project.mediaCleared) return [];
  return [...(models[project.id] ?? []), ...(manifest[project.id] ?? [])];
}

export { srcSetOf } from "./srcset";
