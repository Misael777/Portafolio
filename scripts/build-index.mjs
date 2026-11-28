// Convierte las fichas src/content/docs/*.md en src/content/agent-docs.json, que el agente
// indexa junto con profile.json (ver src/lib/agent/knowledge.ts). Corre solo en prebuild/predev.
//
// Formato de cada ficha:
//   ---
//   id: prosthesis-thesis
//   title: Título que verá el modelo
//   target: prosthesis        (opcional: sección o proyecto relacionado, para el Sprint 6)
//   ---
//   Texto. Los comentarios <!-- --> se descartan (sirven para anotar la fuente).
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DIR = join(ROOT, "src/content/docs");
const OUT = join(ROOT, "src/content/agent-docs.json");

const docs = [];
for (const file of readdirSync(DIR).filter((f) => f.endsWith(".md")).sort()) {
  const raw = readFileSync(join(DIR, file), "utf8").replace(/\r\n/g, "\n");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: falta el bloque --- id/title ---`);
  const meta = Object.fromEntries(
    m[1].split("\n").map((l) => {
      const i = l.indexOf(":");
      return [l.slice(0, i).trim(), l.slice(i + 1).trim()];
    }),
  );
  if (!meta.id || !meta.title) throw new Error(`${file}: id y title son obligatorios`);
  const body = m[2].replace(/<!--[\s\S]*?-->/g, "").trim();
  // un fragmento por párrafo: BM25 trabaja mejor con trozos cortos
  body
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .forEach((text, i) => docs.push({ id: `${meta.id}-${i + 1}`, title: meta.title, target: meta.target || undefined, text }));
}

writeFileSync(OUT, JSON.stringify(docs, null, 2) + "\n");
console.log(`agent-docs.json: ${docs.length} fragmentos de ${new Set(docs.map((d) => d.title)).size} fichas`);
