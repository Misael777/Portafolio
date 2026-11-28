// Smoke test en navegador real (Chrome instalado, sin descargar navegadores).
// Uso: npm run build && npm start (en otra terminal)  →  node scripts/smoke.mjs [url] [outDir]
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const AXE_PATH = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

const URL = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? "smoke-out";
mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const results = [];
const check = (name, ok, extra = "") => results.push(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);

async function run(label, ctxOpts, fn) {
  const ctx = await browser.newContext(ctxOpts);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(URL, { waitUntil: "networkidle" });
  await fn(page);
  check(`[${label}] sin errores de consola`, errors.length === 0, errors.join(" | "));
  await ctx.close();
}

const manifest = JSON.parse(readFileSync(`${import.meta.dirname}/../src/content/media.json`, "utf8"));
const mediaRequests = [];

// 1) Escritorio, movimiento normal
await run("desktop", { viewport: { width: 1440, height: 900 } }, async (page) => {
  page.on("request", (r) => r.url().includes("/media/") && mediaRequests.push(r.url()));
  const cover = page.locator("[data-cover]");
  check("[desktop] cover visible", await cover.isVisible());
  check("[desktop] foco inicial en ENTER", await page.evaluate(() => document.activeElement?.textContent?.includes("Enter portfolio")));
  check("[desktop] sitio inert con cover abierto", await page.evaluate(() => document.getElementById("site")?.inert === true));
  await page.mouse.move(700, 450);
  await page.mouse.move(760, 420, { steps: 8 });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/1-cover-desktop.png` });

  await page.keyboard.press("Enter");
  await cover.waitFor({ state: "detached", timeout: 4000 });
  check("[desktop] cover se cierra con Enter", true);
  check("[desktop] foco en el título del hero", await page.evaluate(() => document.activeElement?.id === "hero-title"));
  check("[desktop] sitio ya no inert", await page.evaluate(() => document.getElementById("site")?.inert === false));
  await page.waitForTimeout(1800);
  const stats = await page.locator(".stat-num").allTextContents();
  check("[desktop] stats terminan en el valor final", stats.join(",") === "3+,~40%,28,70%", stats.join(","));
  await page.screenshot({ path: `${OUT}/2-hero-desktop.png` });

  await page.click('nav a[href="#projects"]');
  await page.waitForTimeout(1200);
  check("[desktop] nav marca la sección activa", (await page.locator('nav a[aria-current="location"]').getAttribute("href")) === "#projects");

  const yBefore = await page.evaluate(() => scrollY);
  await page.reload({ waitUntil: "networkidle" });
  check("[desktop] al recargar no reaparece el cover", (await page.locator("[data-cover]").count()) === 0 || !(await page.locator("[data-cover]").isVisible()));
  await page.waitForTimeout(1500); // > duración de la animación de salida del cover
  const yAfter = await page.evaluate(() => scrollY);
  check("[desktop] al recargar se conserva el scroll (regresión)", Math.abs(yAfter - yBefore) < 50, `antes ${Math.round(yBefore)} / después ${Math.round(yAfter)}`);
  check("[desktop] al recargar el foco no salta al hero", await page.evaluate(() => document.activeElement?.id !== "hero-title"));

  // --- Sprint 2: contenido estático ---
  check("[content] 7 grupos de skills con id", (await page.locator("[data-skill]").count()) === 7);
  check("[content] timeline con 2 empleos", (await page.locator("#experience .timeline-item").count()) === 2);
  check("[content] 3 tarjetas de formación", (await page.locator("#education article").count()) === 3);
  check("[content] mailto correcto", (await page.locator('#contact a[href^="mailto:"]').first().getAttribute("href")) === "mailto:linareswarthonm@gmail.com");
  check("[content] sin placeholders de Sprint 2", (await page.getByText("Coming in Sprint 2").count()) === 0);
  for (const id of ["skills", "experience", "education", "contact"]) {
    // recorre la sección completa (como un visitante), no solo su borde superior
    await page.evaluate(async (id) => {
      const el = document.getElementById(id);
      const top = el.getBoundingClientRect().top + scrollY;
      for (let y = top - 200; y < top + el.offsetHeight; y += innerHeight / 2) {
        // instant: con scroll-behavior:smooth cada scrollTo interrumpiría al anterior
        scrollTo({ top: y, behavior: "instant" });
        await new Promise((r) => setTimeout(r, 150));
      }
    }, id);
    await page.waitForTimeout(1400); // transición 0.8 s + retardo escalonado ≤ 0.16 s
    const hidden = await page.evaluate((id) => [...document.querySelectorAll(`#${id} .reveal`)].filter((el) => getComputedStyle(el).opacity !== "1").length, id);
    check(`[content] #${id} visible tras el reveal`, hidden === 0, hidden ? `${hidden} ocultos` : "");
  }
  await page.locator("#experience").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/6-experience-desktop.png` });
  await page.locator("#skills").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/7-skills-desktop.png` });
  await page.locator("#education").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/8-education-desktop.png` });
  await page.locator("#contact").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/9-contact-desktop.png` });

  // --- Sprint 3: proyectos ---
  check("[projects] 11 proyectos (6 destacados)", (await page.locator("[data-project]").count()) === 11 && (await page.locator("#projects .project-card").count()) === 6);
  check("[projects] ningún .mp4 descargado antes de abrir un modal", !mediaRequests.some((u) => u.endsWith(".mp4")), mediaRequests.filter((u) => u.endsWith(".mp4")).join(","));
  const opener = page.locator('#project-prosthesis [data-open-project="prosthesis"]');
  await opener.scrollIntoViewIfNeeded();
  await opener.click();
  const dialog = page.locator("dialog.project-dialog");
  await dialog.waitFor({ state: "visible" });
  check("[projects] modal abre con el título del proyecto", (await dialog.locator("#project-dialog-title").textContent())?.includes("Shoulder"));
  check("[projects] foco dentro del modal", await page.evaluate(() => !!document.activeElement?.closest("dialog[open]")));
  const thumbs = await dialog.locator(".gallery-thumb").count();
  const prosthesisMedia = manifest.prosthesis?.length ?? 0;
  check("[projects] galería con toda la media del proyecto", thumbs === (prosthesisMedia > 1 ? prosthesisMedia : 0), `${thumbs} thumbs / ${prosthesisMedia} en media.json`);
  if (prosthesisMedia > 1) {
    await dialog.locator(".gallery-stage").focus().catch(() => {});
    await dialog.locator(".gallery-nav").last().click();
    check("[projects] botón siguiente cambia el ítem", (await dialog.locator('.gallery-thumb[aria-pressed="true"]').count()) === 1 && (await dialog.locator(".gallery-thumb").nth(1).getAttribute("aria-pressed")) === "true");
    const vIdx = manifest.prosthesis.findIndex((m) => m.type === "video");
    if (vIdx >= 0) {
      await dialog.locator(".gallery-thumb").nth(vIdx).click();
      check("[projects] video con preload=metadata y póster", (await dialog.locator("video").getAttribute("preload")) === "metadata" && !!(await dialog.locator("video").getAttribute("poster")));
    }
  }
  await page.screenshot({ path: `${OUT}/10-project-dialog.png` });
  await page.addScriptTag({ path: AXE_PATH });
  const axeDialog = await page.evaluate(async () => {
    const r = await window.axe.run(document.querySelector("dialog[open]"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } });
    return r.violations.map((v) => `${v.id}(${v.nodes.length})`);
  });
  check("[a11y] axe WCAG AA en el modal", axeDialog.length === 0, axeDialog.join(" | "));
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  check("[projects] Escape cierra y el foco vuelve al botón", await page.evaluate(() => document.activeElement?.getAttribute("data-open-project") === "prosthesis"));

  await page.locator('[data-open-project="nova"]').click();
  await dialog.waitFor({ state: "visible" });
  check("[projects] NOVA (NDA) sin galería y con aviso", (await dialog.locator(".gallery-stage").count()) === 0 && (await dialog.getByText("Under NDA").count()) > 0);
  await page.keyboard.press("Escape");
  check("[projects] ninguna petición a /media/nova/", !mediaRequests.some((u) => u.includes("/media/nova/")));
  await page.locator("#projects").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/11-projects.png` });

  // --- Accesibilidad: axe-core, reglas WCAG 2.x A/AA ---
  await page.addScriptTag({ path: AXE_PATH });
  const axe = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"] } });
    return r.violations.map((v) => `${v.id}(${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" , ")}`);
  });
  check("[a11y] axe WCAG AA sin violaciones", axe.length === 0, axe.join(" | "));
});

// 1b) Sin JavaScript: todo el contenido debe verse (reveal y cover dependen de JS)
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "load" });
  check("[no-js] cover oculto", !(await page.locator("[data-cover]").isVisible()));
  const hidden = await page.evaluate(() => [...document.querySelectorAll(".reveal")].filter((el) => getComputedStyle(el).opacity !== "1").length);
  check("[no-js] secciones visibles", hidden === 0, hidden ? `${hidden} ocultos` : "");
  await ctx.close();
}

// 2) Móvil (táctil)
await run("mobile", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, async (page) => {
  await page.waitForTimeout(1000);
  await page.screenshot({ path: `${OUT}/3-cover-mobile.png` });
  await page.tap("text=Enter portfolio");
  await page.locator("[data-cover]").waitFor({ state: "detached", timeout: 4000 });
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${OUT}/4-hero-mobile.png` });
  check("[mobile] sin cursor custom", !(await page.evaluate(() => document.documentElement.classList.contains("custom-cursor"))));
  await page.tap('button[aria-controls="nav-links"]');
  check("[mobile] menú abre (aria-expanded)", (await page.getAttribute('button[aria-controls="nav-links"]', "aria-expanded")) === "true");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  check("[mobile] sin scroll horizontal", !overflow);
});

// 3) prefers-reduced-motion
await run("reduced", { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" }, async (page) => {
  await page.screenshot({ path: `${OUT}/5-cover-reduced.png` });
  check("[reduced] sin cursor custom", !(await page.evaluate(() => document.documentElement.classList.contains("custom-cursor"))));
  check("[reduced] sin barrido animado en el cover", !(await page.locator(".cover-scan").isVisible()));
  await page.keyboard.press("Enter");
  await page.locator("[data-cover]").waitFor({ state: "detached", timeout: 2000 });
  const stats = await page.locator(".stat-num").allTextContents();
  check("[reduced] stats en valor final sin animar", stats.join(",") === "3+,~40%,28,70%", stats.join(","));
});

// 4) FPS aproximados del fog cloud (escritorio)
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "networkidle" });
  const fps = await page.evaluate(
    () =>
      new Promise((res) => {
        let f = 0;
        const t0 = performance.now();
        const tick = () => (++f, performance.now() - t0 < 2000 ? requestAnimationFrame(tick) : res((f * 1000) / (performance.now() - t0)));
        requestAnimationFrame(tick);
      }),
  );
  check("[perf] fog cloud ≥ 50 fps (headless)", fps >= 50, `${fps.toFixed(1)} fps`);
  await ctx.close();
}

await browser.close();
console.log(results.join("\n"));
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
