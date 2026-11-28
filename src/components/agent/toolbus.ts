/**
 * Ejecutor en el navegador de las acciones del agente (y del tour guiado).
 * Todo pasa por una lista blanca: nombre de tool conocido + IDs que existen en la página
 * (ToolTargets, generado en el servidor desde profile.json). Un ID inválido se ignora y se registra.
 */
import { OPEN_PROJECT_EVENT, type OpenProjectDetail } from "@/components/media/ProjectDialog";
import type { ToolTargets } from "@/lib/agent/tools";

export type ToolCall = { name: string; args: Record<string, unknown> };
export type ToolResult = { ok: true; label: string } | { ok: false; reason: string };

/** Evento que escucha la barra "El asistente te está mostrando…" (GuideBar). */
export const GUIDE_EVENT = "portfolio:guide";
export type GuideDetail = { label: string } | { label: null };

const HIGHLIGHT_MS = 4500;
let highlighted: Element | null = null;
let highlightTimer: number | undefined;

const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function clearHighlight() {
  window.clearTimeout(highlightTimer);
  highlighted?.classList.remove("is-highlighted");
  highlighted = null;
}

function focusOn(el: Element, block: ScrollLogicalPosition, highlight: boolean) {
  clearHighlight();
  el.scrollIntoView({ behavior: reduced() ? "instant" : "smooth", block });
  if (!highlight) return;
  el.classList.add("is-highlighted");
  highlighted = el;
  highlightTimer = window.setTimeout(clearHighlight, HIGHLIGHT_MS);
}

function announce(label: string) {
  window.dispatchEvent(new CustomEvent<GuideDetail>(GUIDE_EVENT, { detail: { label } }));
}

function openProject(id: string, mediaId?: string) {
  window.dispatchEvent(new CustomEvent<OpenProjectDetail>(OPEN_PROJECT_EVENT, { detail: { id, mediaId } }));
}

const str = (v: unknown) => (typeof v === "string" ? v : "");

export function runTool(call: ToolCall, t: ToolTargets, labels: { showing: string; sep?: string }): ToolResult {
  const sep = labels.sep ?? " › ";
  const fail = (reason: string): ToolResult => {
    console.warn(`[agent] acción ignorada: ${call.name}`, call.args, `— ${reason}`);
    return { ok: false, reason };
  };
  const a = call.args ?? {};

  switch (call.name) {
    case "navigate_to": {
      const id = str(a.section_id);
      const el = t.sections[id] && document.getElementById(id === "hero" ? "top" : id); // el hero usa id="top"
      if (!el) return fail(`sección desconocida "${id}"`);
      focusOn(el, "start", false);
      announce(t.sections[id]);
      return { ok: true, label: t.sections[id] };
    }
    case "highlight_project": {
      const id = str(a.project_id);
      const el = t.projects[id] && document.getElementById(`project-${id}`);
      if (!el) return fail(`proyecto desconocido "${id}"`);
      focusOn(el, "center", true);
      const label = `${t.sections.projects ?? "Projects"}${sep}${t.projects[id]}`;
      announce(label);
      return { ok: true, label };
    }
    case "show_skill": {
      const id = str(a.category);
      const el = t.skills[id] && document.getElementById(`skill-${id}`);
      if (!el) return fail(`grupo de skills desconocido "${id}"`);
      focusOn(el, "center", true);
      const label = `${t.sections.skills ?? "Skills"}${sep}${t.skills[id]}`;
      announce(label);
      return { ok: true, label };
    }
    case "open_modal": {
      const id = str(a.project_id);
      if (!t.projects[id]) return fail(`proyecto desconocido "${id}"`);
      const mediaId = str(a.media_id) || undefined;
      const media = mediaId ? t.media[mediaId] : undefined;
      if (mediaId && media?.project !== id) return fail(`media "${mediaId}" no pertenece a "${id}"`);
      clearHighlight();
      openProject(id, mediaId);
      const label = `${t.projects[id]}${media ? sep + media.label.split(":")[0] : ""}`;
      announce(label);
      return { ok: true, label };
    }
    case "play_video": {
      const id = str(a.video_id);
      const media = t.media[id];
      if (!media || media.type !== "video") return fail(`video desconocido "${id}"`);
      clearHighlight();
      openProject(media.project, id);
      // el navegador puede bloquear el autoplay: en ese caso el video queda listo con sus controles
      window.setTimeout(() => void document.querySelector<HTMLVideoElement>("dialog[open] video")?.play().catch(() => {}), 350);
      const label = `${t.projects[media.project]}${sep}${media.label}`;
      announce(label);
      return { ok: true, label };
    }
    default:
      return fail("tool desconocida");
  }
}

/** Modo texto (modelos sin tool calling): extrae <tool>{"name":…,"args":{…}}</tool> del mensaje. */
const TAG = /<tool>\s*([\s\S]*?)\s*<\/tool>/g;
export function parseToolTags(text: string): ToolCall[] {
  const calls: ToolCall[] = [];
  for (const [, json] of text.matchAll(TAG)) {
    try {
      const v = JSON.parse(json);
      if (v && typeof v.name === "string" && v.args && typeof v.args === "object") calls.push({ name: v.name, args: v.args });
    } catch {
      console.warn("[agent] bloque <tool> inválido:", json);
    }
  }
  return calls.slice(0, 2);
}
export const stripToolTags = (text: string) => text.replace(TAG, "").replace(/<tool>[\s\S]*$/, "").trim();
