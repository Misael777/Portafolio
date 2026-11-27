import { z } from "zod";
import raw from "@/content/profile.json";

/**
 * profile.json es la ÚNICA fuente de verdad del sitio y del agente.
 * Se valida al importar: si falta un campo, `next build` falla.
 * El esquema crece sprint a sprint (skills, experience, projects…).
 */
const Localized = z.object({ es: z.string().min(1), en: z.string().min(1) });

export const ProfileSchema = z.object({
  name: z.string().min(1),
  role: z.string().min(1),
  location: z.string().min(1),
  summary: Localized,
  contact: z.object({
    email: z.email(),
    github: z.url(),
    linkedin: z.url().optional(),
  }),
});

export type Profile = z.infer<typeof ProfileSchema>;

export const profile: Profile = ProfileSchema.parse(raw);
