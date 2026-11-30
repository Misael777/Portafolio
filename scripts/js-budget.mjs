// Presupuesto de JS de la primera carga (Sprint 7): suma los scripts que descarga la página
// antes de cualquier interacción, en bytes comprimidos (lo que viaja por la red) y sin comprimir.
// Uso: node scripts/js-budget.mjs [url] [límite KB comprimidos, por defecto 150]
import { chromium } from "playwright-core";

const url = process.argv[2] ?? "http://localhost:3000";
const limitKb = Number(process.argv[3] ?? 150);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage();
const cdp = await page.context().newCDPSession(page);
await cdp.send("Network.enable");
const scripts = new Map();
cdp.on("Network.responseReceived", (e) => {
  if (e.type === "Script") scripts.set(e.requestId, { url: e.response.url, wire: 0, raw: 0 });
});
cdp.on("Network.dataReceived", (e) => {
  const s = scripts.get(e.requestId);
  if (s) s.raw += e.dataLength;
});
cdp.on("Network.loadingFinished", (e) => {
  const s = scripts.get(e.requestId);
  if (s) s.wire = e.encodedDataLength;
});
await page.goto(url, { waitUntil: "networkidle" });
await page.waitForTimeout(1500);
await browser.close();

const rows = [...scripts.values()].sort((a, b) => b.wire - a.wire);
const kb = (n) => (n / 1024).toFixed(1);
for (const r of rows) console.log(`${kb(r.wire).padStart(7)} KB  ${kb(r.raw).padStart(7)} KB  ${r.url.replace(/^https?:\/\/[^/]+/, "")}`);
const wire = rows.reduce((s, r) => s + r.wire, 0);
const raw = rows.reduce((s, r) => s + r.raw, 0);
console.log(`\nTotal JS primera carga: ${kb(wire)} KB comprimidos (${kb(raw)} KB sin comprimir) en ${rows.length} archivos · límite ${limitKb} KB`);
process.exit(wire / 1024 <= limitKb ? 0 : 1);
