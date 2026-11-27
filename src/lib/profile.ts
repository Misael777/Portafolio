import { z } from "zod";
import raw from "@/content/profile.json";

/**
 * profile.json es la ÚNICA fuente de verdad del sitio y del agente.
 * Se valida al importar: si falta un campo, `next build` falla.
 * Toda métrica lleva `source` (de dónde sale el dato) para no publicar nada inventado.
 */
const Localized = z.object({ es: z.string().min(1), en: z.string().min(1) });

const Stat = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  value: z.number().nonnegative(),
  prefix: z.string().optional(),
  suffix: z.string().optional(),
  label: Localized,
  source: z.string().min(1),
});

const Section = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  label: Localized,
});

export const ProfileSchema = z.object({
  name: z.string().min(1),
  shortName: z.object({ first: z.string().min(1), last: z.string().min(1) }),
  initials: z.string().min(1).max(3),
  role: z.string().min(1),
  tagline: z.string().min(1),
  location: z.string().min(1),
  availability: Localized,
  summary: Localized,
  heroSummary: Localized,
  stats: z.array(Stat).min(1).max(6),
  sections: z.array(Section).min(1),
  contact: z.object({
    email: z.email(),
    github: z.url(),
    linkedin: z.url().optional(),
  }),
});

export type Profile = z.infer<typeof ProfileSchema>;
export type Stat = z.infer<typeof Stat>;
export type Locale = keyof z.infer<typeof Localized>;

export const profile: Profile = ProfileSchema.parse(raw);

/** Idioma de la UI. El selector ES/EN llega en el Sprint 7; por ahora inglés (público internacional). */
export const locale: Locale = "en";
