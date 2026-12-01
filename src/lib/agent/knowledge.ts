import docs from "@/content/agent-docs.json";
import { profile, type Localized } from "@/lib/profile";

/**
 * Base de conocimiento del agente. Sale SOLO de profile.json (ya verificado) y de las fichas
 * src/content/docs/*.md. Los campos `source` (rutas internas, nombres de clientes) no se indexan.
 */
export type Chunk = { id: string; title: string; text: string; target?: string };

const both = (l: Localized) => (l.en === l.es ? l.en : `${l.en} / ${l.es}`);
const list = (items: string[]) => items.join("; ");

function profileChunks(): Chunk[] {
  const p = profile;
  const out: Chunk[] = [
    {
      id: "about",
      title: "About Misael",
      target: "hero",
      text: [
        `${p.name} — ${p.role}. ${p.tagline}.`,
        both(p.summary),
        both(p.heroSummary),
        `Location: ${both(p.contact.location)}. Availability: ${both(p.availability)}.`,
        `Key figures: ${p.stats.map((s) => `${s.prefix ?? ""}${s.value}${s.suffix ?? ""} ${s.label.en}`).join("; ")}.`,
      ].join(" "),
    },
    {
      id: "contact",
      title: "Contact",
      target: "contact",
      text: `Email: ${p.contact.email}. GitHub: ${p.contact.github}. ${both(p.contact.location)}. The best way to reach Misael is by email. / La mejor forma de contactarlo es por correo.`,
    },
  ];
  for (const s of p.skills) {
    out.push({ id: `skill-${s.id}`, title: `Skills — ${s.title.en}`, target: "skills", text: `${both(s.title)}: ${list(s.items)}.` });
  }
  for (const e of p.experience) {
    out.push({
      id: `experience-${e.id}`,
      title: `Experience — ${e.role.en} at ${e.org.en}`,
      target: "experience",
      text: [`${both(e.role)} — ${both(e.org)} (${both(e.period)}, ${both(e.location)}).`, ...e.highlights.map((h) => h.en), `Tags: ${list(e.tags)}.`].join(" "),
    });
  }
  for (const ed of p.education) {
    out.push({
      id: `education-${ed.id}`,
      title: `Education — ${ed.title.en}`,
      target: "education",
      text: [`${both(ed.title)} — ${both(ed.org)} (${both(ed.period)}).`, ...ed.highlights.map((h) => h.en)].join(" "),
    });
  }
  for (const pr of p.projects) {
    const flags = [
      pr.nda && "UNDER NDA: only this public-level description may be shared; no internal details, clients, architecture or data.",
      pr.confidential && "CONFIDENTIAL invention (no patent yet): only the idea may be shared; no materials, parameters, circuits or implementation details.",
    ].filter(Boolean);
    out.push({
      id: `project-${pr.id}`,
      title: `Project — ${pr.title.en}`,
      target: pr.id,
      text: [
        `${both(pr.title)}. ${both(pr.org)} · ${both(pr.period)} · ${both(pr.category)} · ${both(pr.status)}.`,
        ...flags,
        `Problem: ${pr.problem.en}`,
        `Solution: ${pr.solution.en}`,
        pr.results.length ? `Results: ${pr.results.map((r) => r.text.en).join("; ")}.` : "",
        `Stack: ${list(pr.stack)}.`,
        pr.note ? `Note: ${pr.note.en}` : "",
        pr.repo ? `Public repository: ${pr.repo}` : "No public repository.",
      ]
        .filter(Boolean)
        .join(" "),
    });
  }
  return out;
}

export const CHUNKS: Chunk[] = [...profileChunks(), ...(docs as Chunk[])];

/** Resumen fijo que va en todas las peticiones: sirve para preguntas generales ("¿qué proyectos tiene?"). */
export const DIGEST = (() => {
  const p = profile;
  return [
    `${p.name} — ${p.role}. ${p.summary.en} ${both(p.availability)}. Contact: ${p.contact.email} · ${p.contact.github}.`,
    `Experience: ${p.experience.map((e) => `${e.role.en} at ${e.org.en} (${e.period.en})`).join("; ")}.`,
    `Education: ${p.education.map((e) => `${e.title.en} — ${e.org.en} (${e.period.en})`).join("; ")}.`,
    `Projects (${p.projects.length}): ${p.projects
      .map((pr) => `${pr.title.en} [${pr.category.en}${pr.nda ? ", under NDA" : ""}${pr.confidential ? ", confidential" : ""}]`)
      .join("; ")}.`,
    `Skill areas: ${p.skills.map((s) => s.title.en).join(", ")}.`,
  ].join("\n");
})();

// ---------------- BM25 ----------------
const STOP = new Set(
  (
    "a an the and or of to in on for with by at from is are was were be been it its this that these those as about what which who how when where why do does did " +
    "can could would should he his him she her they them their you your i me my we our tell show " +
    "el la los las un una unos unas y o de del al en con por para sobre que qué cual cuál quien quién como cómo cuando cuándo donde dónde es son fue fueron ser " +
    "su sus se lo le les me mi mis tu tus te nos este esta estos estas ese esa eso hay tiene tienen cuéntame cuentame dime muestra misael"
  ).split(" "),
);

export function tokenize(text: string): string[] {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter((t) => t.length > 1 && !STOP.has(t))
    .map((t) => (t.length > 4 && t.endsWith("s") ? t.slice(0, -1) : t));
}

const K1 = 1.4;
const B = 0.75;
const index = CHUNKS.map((c) => {
  const tokens = tokenize(`${c.title} ${c.title} ${c.text}`); // el título pesa doble
  const tf = new Map<string, number>();
  for (const t of tokens) tf.set(t, (tf.get(t) ?? 0) + 1);
  return { chunk: c, tf, len: tokens.length };
});
const avgLen = index.reduce((s, d) => s + d.len, 0) / index.length;
const df = new Map<string, number>();
for (const d of index) for (const t of d.tf.keys()) df.set(t, (df.get(t) ?? 0) + 1);
const idf = (t: string) => {
  const n = df.get(t) ?? 0;
  return Math.log(1 + (index.length - n + 0.5) / (n + 0.5));
};

/** Los k fragmentos más relevantes para la consulta (BM25). */
export function search(query: string, k = 6): Chunk[] {
  const q = [...new Set(tokenize(query))];
  if (!q.length) return [];
  return index
    .map((d) => {
      let score = 0;
      for (const t of q) {
        const f = d.tf.get(t);
        if (f) score += idf(t) * ((f * (K1 + 1)) / (f + K1 * (1 - B + (B * d.len) / avgLen)));
      }
      return { chunk: d.chunk, score };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
    .map((r) => r.chunk);
}
