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

const Id = z.string().regex(/^[a-z0-9-]+$/);

export const SKILL_ICONS = ["spark", "chip", "network", "cloud", "database", "code", "gear"] as const;

const SkillGroup = z.object({
  id: Id, // también es el argumento de la tool show_skill(category) del agente (Sprint 6)
  icon: z.enum(SKILL_ICONS),
  title: Localized,
  items: z.array(z.string().min(1)).min(1),
  source: z.string().min(1),
});

const Experience = z.object({
  id: Id,
  role: Localized,
  org: z.string().min(1),
  period: Localized,
  start: z.string().regex(/^\d{4}-\d{2}$/),
  location: z.string().min(1),
  highlights: z.array(Localized).min(1),
  tags: z.array(z.string()).default([]),
  source: z.string().min(1),
});

const Education = z.object({
  id: Id,
  kind: z.enum(["degree", "thesis", "research"]),
  title: Localized,
  org: z.string().min(1),
  period: Localized,
  highlights: z.array(Localized).default([]),
  link: z.url().optional(),
  source: z.string().min(1),
});

const Project = z.object({
  id: Id, // carpeta de media (public/media/raw/<id>) y argumento de highlight_project (Sprint 6)
  featured: z.boolean(),
  title: Localized,
  org: z.string().min(1),
  period: Localized,
  category: Localized,
  status: Localized,
  problem: Localized,
  solution: Localized,
  results: z.array(z.object({ text: Localized, source: z.string().min(1) })),
  stack: z.array(z.string().min(1)).min(1),
  repo: z.url().optional(),
  /** Bajo NDA: nunca se muestra media aunque exista en la carpeta. */
  nda: z.boolean().optional(),
  /** NDA con material revisado a mano y aprobado para publicar (solo modo demo / datos de ejemplo). */
  mediaCleared: z.boolean().optional(),
  /** Invención sin patente / reservado: muestra la nota y no enlaza repos. */
  confidential: z.boolean().optional(),
  note: Localized.optional(),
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
  skills: z.array(SkillGroup).min(1),
  experience: z.array(Experience).min(1),
  education: z.array(Education).min(1),
  projects: z.array(Project).min(1),
  contact: z.object({
    email: z.email(),
    github: z.url(),
    linkedin: z.url().optional(),
    location: Localized,
  }),
}).superRefine((p, ctx) => {
  // Los ids son destinos de las tools del agente (Sprint 6): deben ser únicos por colección.
  for (const p2 of p.projects) {
    if ((p2.nda || p2.confidential) && p2.repo)
      ctx.addIssue({ code: "custom", path: ["projects"], message: `${p2.id}: un proyecto NDA/confidencial no puede enlazar un repo` });
  }
  for (const key of ["stats", "sections", "skills", "experience", "education", "projects"] as const) {
    const seen = new Set<string>();
    for (const item of p[key]) {
      if (seen.has(item.id)) ctx.addIssue({ code: "custom", path: [key], message: `id duplicado: ${item.id}` });
      seen.add(item.id);
    }
  }
});

export type Profile = z.infer<typeof ProfileSchema>;
export type Stat = z.infer<typeof Stat>;
export type SkillGroup = z.infer<typeof SkillGroup>;
export type SkillIcon = (typeof SKILL_ICONS)[number];
export type Project = z.infer<typeof Project>;
export type Localized = z.infer<typeof Localized>;
export type Locale = keyof Localized;

export const profile: Profile = ProfileSchema.parse(raw);

/** Idiomas del sitio: "/" en inglés (público internacional) y "/es" en español. */
export const LOCALES = ["en", "es"] as const satisfies readonly Locale[];
export const DEFAULT_LOCALE: Locale = "en";
export const localePath = (l: Locale) => (l === DEFAULT_LOCALE ? "/" : `/${l}`);
