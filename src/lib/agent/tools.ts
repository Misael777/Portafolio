import { tool } from "ai";
import { z } from "zod";
import { mediaFor } from "@/lib/media";
import { profile, type Locale } from "@/lib/profile";

/**
 * Tools con las que el agente guía la página. La acción la ejecuta SIEMPRE el navegador, que valida
 * los IDs contra la lista blanca (components/agent/toolbus.ts). En el servidor, `pageTools(true)`
 * agrega un `execute` trivial ("mostrado") para que el modelo pueda escribir su respuesta en un
 * segundo paso: muchos modelos llaman a la tool y terminan sin texto si no reciben resultado.
 * Los enums salen de profile.json / media, así que el modelo no puede inventar IDs.
 */
const sections = ["hero", ...profile.sections.map((s) => s.id)] as [string, ...string[]];
const projects = profile.projects.map((p) => p.id) as [string, ...string[]];
const skills = profile.skills.map((s) => s.id) as [string, ...string[]];
const media = profile.projects.flatMap((p) => mediaFor(p).map((m) => ({ ...m, project: p.id })));
const mediaIds = [...new Set(media.map((m) => m.id))];
const videoIds = media.filter((m) => m.type === "video").map((m) => m.id);

const DEFS = {
  navigate_to: tool({
    description: "Scroll the page to a section.",
    inputSchema: z.object({ section_id: z.enum(sections) }),
  }),
  highlight_project: tool({
    description: "Scroll to a project card and highlight it.",
    inputSchema: z.object({ project_id: z.enum(projects) }),
  }),
  open_modal: tool({
    description: "Open a project's case study. Optionally start at a media item (e.g. 'prosthesis-3d' opens the interactive 3D model).",
    inputSchema: z.object({
      project_id: z.enum(projects),
      ...(mediaIds.length ? { media_id: z.enum(mediaIds as [string, ...string[]]).optional() } : {}),
    }),
  }),
  show_skill: tool({
    description: "Scroll to a skill group and highlight it.",
    inputSchema: z.object({ category: z.enum(skills) }),
  }),
  ...(videoIds.length
    ? {
        play_video: tool({
          description: "Open a project video in the case study and start playing it.",
          inputSchema: z.object({ video_id: z.enum(videoIds as [string, ...string[]]) }),
        }),
      }
    : {}),
};

type Defs = typeof DEFS;
export function pageTools(withExecute: boolean): Defs {
  if (!withExecute) return DEFS;
  return Object.fromEntries(
    Object.entries(DEFS).map(([name, def]) => [name, { ...def, execute: async () => ({ shown: true, note: "Done in the visitor's browser. Now answer in text." }) }]),
  ) as unknown as Defs;
}

/** Lista de IDs válidos para el prompt. */
export const TOOL_GUIDE = [
  `Sections: ${sections.join(", ")}.`,
  `Projects: ${profile.projects.map((p) => `${p.id} (${p.title.en})`).join("; ")}.`,
  `Skill groups: ${profile.skills.map((s) => `${s.id} (${s.title.en})`).join("; ")}.`,
  mediaIds.length ? `Media: ${media.map((m) => `${m.id} [${m.type}, project ${m.project}]`).join("; ")}.` : "",
]
  .filter(Boolean)
  .join("\n");

/** Lo que el cliente necesita para validar y rotular las acciones (sin importar profile.json en el navegador). */
export type ToolTargets = {
  sections: Record<string, string>;
  projects: Record<string, string>;
  skills: Record<string, string>;
  media: Record<string, { project: string; type: string; label: string }>;
};

export function toolTargets(locale: Locale, sectionLabels: Record<string, string>): ToolTargets {
  return {
    sections: Object.fromEntries(sections.map((id) => [id, sectionLabels[id] ?? id])),
    projects: Object.fromEntries(profile.projects.map((p) => [p.id, p.title[locale].split(" — ")[0]])),
    skills: Object.fromEntries(profile.skills.map((s) => [s.id, s.title[locale]])),
    media: Object.fromEntries(media.map((m) => [m.id, { project: m.project, type: m.type, label: m.alt[locale] }])),
  };
}
