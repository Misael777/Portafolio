// Lighthouse móvil (Sprint 7). Corre la CLI de Lighthouse (npx, no es dependencia del proyecto)
// contra cada URL y resume las 4 categorías + métricas. Escribe los JSON en <outDir>.
// Uso: node scripts/lighthouse.mjs [baseUrl] [outDir]   ·   LH_MIN=90 hace fallar si alguna categoría queda debajo.
// Nota: mide en la máquina local. En Windows el layout de texto bajo throttling sale mucho más lento que en
// Linux (pila de fuentes del sistema), así que la referencia es la corrida de CI (ubuntu) o PageSpeed Insights.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const out = process.argv[3] ?? "smoke-out";
const min = Number(process.env.LH_MIN ?? 0);
mkdirSync(out, { recursive: true });
// npx vía node: en Windows execFile no puede lanzar npx.cmd directamente (igual que scripts/cad/build.mjs)
const npx = [join(dirname(process.execPath), "node_modules/npm/bin/npx-cli.js"), join(dirname(process.execPath), "../lib/node_modules/npm/bin/npx-cli.js")].find(existsSync);

let failed = false;
for (const [name, path] of [["en", "/"], ["es", "/es"]]) {
  const file = `${out}/lighthouse-${name}.json`;
  execFileSync(process.execPath, [npx, "--yes", "lighthouse@12", base + path, "--only-categories=performance,accessibility,best-practices,seo", "--output=json", `--output-path=${file}`, "--chrome-flags=--headless=new --no-sandbox", "--quiet"], { stdio: "inherit" });
  const r = JSON.parse(readFileSync(file, "utf8"));
  const scores = Object.entries(r.categories).map(([k, c]) => [k, Math.round(c.score * 100)]);
  const m = ["first-contentful-paint", "largest-contentful-paint", "total-blocking-time", "cumulative-layout-shift", "speed-index"].map((id) => `${id.split("-").map((w) => w[0]).join("").toUpperCase()} ${r.audits[id].displayValue}`);
  console.log(`${path.padEnd(4)} ${scores.map(([k, s]) => `${k} ${s}`).join(" · ")}\n     ${m.join(" · ")}`);
  if (min && scores.some(([, s]) => s < min)) failed = true;
}
process.exit(failed ? 1 : 0);
