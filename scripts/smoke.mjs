// Smoke test en navegador real (Chrome instalado, sin descargar navegadores).
// Uso: npm run build && npm start (en otra terminal)  →  node scripts/smoke.mjs [url] [outDir]
// Con chat: el límite por IP (10 msgs/h, en memoria) hace fallar una 2.ª corrida contra el MISMO servidor: reinícialo entre corridas.
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";

const AXE_PATH = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

const URL = process.argv[2] ?? "http://localhost:3000";
const OUT = process.argv[3] ?? "smoke-out";
mkdirSync(OUT, { recursive: true });

// Permite WebGL por software (SwiftShader) cuando no hay GPU, como en CI; con GPU no cambia nada.
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--enable-unsafe-swiftshader"] });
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
const models = JSON.parse(readFileSync(`${import.meta.dirname}/../src/content/models.json`, "utf8"));
const mediaRequests = [];

// 1) Escritorio, movimiento normal
await run("desktop", { viewport: { width: 1440, height: 900 } }, async (page) => {
  page.on("request", (r) => (r.url().includes("/media/") || r.url().includes("/models/")) && mediaRequests.push(r.url()));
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
  check("[3d] ningún .glb descargado antes de abrir el visor", !mediaRequests.some((u) => u.endsWith(".glb")));
  check("[3d] la tarjeta de la prótesis usa el póster del modelo", (await page.locator("#project-prosthesis .project-cover img").getAttribute("src"))?.includes("/models/prosthesis-poster"));
  const opener = page.locator('#project-prosthesis [data-open-project="prosthesis"]:not([data-media])');
  await opener.scrollIntoViewIfNeeded();
  await opener.click();
  const dialog = page.locator("dialog.project-dialog");
  await dialog.waitFor({ state: "visible" });
  check("[projects] modal abre con el título del proyecto", (await dialog.locator("#project-dialog-title").textContent())?.includes("Shoulder"));
  check("[projects] foco dentro del modal", await page.evaluate(() => !!document.activeElement?.closest("dialog[open]")));
  const thumbs = await dialog.locator(".gallery-thumb").count();
  const prosthesisMedia = (manifest.prosthesis?.length ?? 0) + (models.prosthesis?.length ?? 0);
  check("[projects] galería con toda la media del proyecto", thumbs === (prosthesisMedia > 1 ? prosthesisMedia : 0), `${thumbs} thumbs / ${prosthesisMedia} en media.json`);
  if (prosthesisMedia > 1) {
    await dialog.locator(".gallery-stage").focus().catch(() => {});
    await dialog.locator(".gallery-thumb").first().click();
    await dialog.locator(".gallery-nav").last().click();
    check("[projects] botón siguiente cambia el ítem", (await dialog.locator('.gallery-thumb[aria-pressed="true"]').count()) === 1 && (await dialog.locator(".gallery-thumb").nth(1).getAttribute("aria-pressed")) === "true");
    const vIdx = [...(models.prosthesis ?? []), ...(manifest.prosthesis ?? [])].findIndex((m) => m.type === "video");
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
  // NOVA sigue bajo NDA (aviso visible), pero publica solo el material revisado del modo demostración
  check("[projects] NOVA (NDA) con aviso y galería aprobada", (await dialog.locator(".gallery-stage").count()) > 0 && (await dialog.getByText("Under NDA").count()) > 0);
  await page.keyboard.press("Escape");
  check("[projects] nunca se pide media sin procesar (/media/raw/)", !mediaRequests.some((u) => u.includes("/media/raw/")));

  // --- Sprint 4: visor 3D ---
  const explore = page.locator('[data-media="prosthesis-3d"]');
  await explore.scrollIntoViewIfNeeded();
  await explore.click();
  await dialog.waitFor({ state: "visible" });
  const host = dialog.locator(".model-host");
  const ready = await host
    .and(page.locator('[data-status="ready"]'))
    .waitFor({ timeout: 20000 })
    .then(() => true)
    .catch(() => false);
  check("[3d] «Explore in 3D» abre el visor y carga el GLB", ready, `estado: ${await host.getAttribute("data-status")}`);
  check("[3d] el GLB se pide recién al abrir", mediaRequests.some((u) => u.endsWith("/models/prosthesis.glb")));
  await page.locator(".model-range").fill("100");
  await page.locator(".model-chip", { hasText: "Moving platform" }).click();
  check("[3d] botón de pieza con aria-pressed y descripción", (await page.locator(".model-chip", { hasText: "Moving platform" }).getAttribute("aria-pressed")) === "true" && ((await dialog.locator(".model-toolbar [aria-live=polite]").textContent()) ?? "").length > 10);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/12-model-viewer.png` });
  await page.addScriptTag({ path: AXE_PATH });
  const axe3d = await page.evaluate(async () => {
    const r = await window.axe.run(document.querySelector("dialog[open]"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } });
    return r.violations.map((v) => `${v.id}(${v.nodes.length})`);
  });
  check("[a11y] axe WCAG AA en el visor 3D", axe3d.length === 0, axe3d.join(" | "));
  await page.keyboard.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  check("[3d] Escape cierra y el foco vuelve a «Explore in 3D»", await page.evaluate(() => document.activeElement?.getAttribute("data-media") === "prosthesis-3d"));
  const freed = await page
    .locator("canvas.model-canvas")
    .waitFor({ state: "detached", timeout: 3000 })
    .then(() => true)
    .catch(() => false);
  check("[3d] al cerrar se libera el canvas WebGL", freed);
  await page.locator("#projects").scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${OUT}/11-projects.png` });

  // --- Sprint 5: chat (en CI corre con CHAT_MOCK=1: modelo simulado, sin cuota) ---
  const orb = page.locator(".chat-orb");
  check("[chat] botón flotante visible", await orb.isVisible());
  await orb.click();
  await page.locator("#chat-input").waitFor();
  check("[chat] al abrir, el foco va al campo de texto", await page.evaluate(() => document.activeElement?.id === "chat-input"));
  const chatRes = page.waitForResponse((r) => r.url().endsWith("/api/chat"));
  await page.locator(".chat-suggestions button").first().click();
  check("[chat] sugerencia servida desde la caché (sin cuota)", (await (await chatRes).headerValue("x-chat-cache")) === "hit");
  await page.locator(".chat-msg-ai").nth(1).waitFor();
  await page.waitForFunction(() => !document.querySelector(".chat-send")?.textContent?.match(/Stop|Detener/));
  check("[chat] respuesta en caché con datos del perfil", ((await page.locator(".chat-msg-ai").nth(1).textContent()) ?? "").includes("Mechatronics engineer"));
  if (process.env.CHAT_MOCK === "1" || process.argv.includes("--mock")) {
    await page.waitForFunction(() => document.querySelector(".chat-send")?.textContent?.trim() === "Send");
    await page.locator("#chat-input").fill("Did he use TensorRT for textile inspection?");
    await page.keyboard.press("Enter");
    await page.locator(".chat-msg-ai").nth(2).waitFor({ timeout: 10000 });
    await page.waitForFunction(() => document.querySelectorAll(".chat-msg-ai")[2]?.textContent?.includes("."));
    check("[chat] recuperación BM25 trae el proyecto correcto", ((await page.locator(".chat-msg-ai").nth(2).textContent()) ?? "").includes("Textile Defect Inspection"));
    // --- Sprint 6: el agente guía la página (tool call simulada) ---
    await page.waitForFunction(() => document.querySelector(".chat-send")?.textContent?.trim() === "Send");
    await page.locator("#chat-input").fill("show me the prosthesis in 3D");
    await page.keyboard.press("Enter");
    const toolDialog = await page.locator("dialog[open] .model-host").waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
    check("[tools] open_modal del agente abre el visor 3D", toolDialog);
    await page.keyboard.press("Escape");
    await page.locator("dialog[open]").waitFor({ state: "detached" }).catch(() => {});
    check("[tools] chip para repetir la acción", (await page.locator(".chat-actions button").count()) >= 1);
    const warns = [];
    page.on("console", (m) => m.type() === "warning" && m.text().includes("[agent]") && warns.push(m.text()));
    await page.waitForFunction(() => document.querySelector(".chat-send")?.textContent?.trim() === "Send");
    const before = await page.locator(".chat-msg-ai").count();
    await page.locator("#chat-input").fill("invalid id test");
    await page.keyboard.press("Enter");
    await page.waitForFunction((n) => document.querySelectorAll(".chat-msg-ai").length > n, before);
    await page.waitForFunction(() => document.querySelector(".chat-send")?.textContent?.trim() === "Send");
    await page.waitForTimeout(400);
    const lastText = (await page.locator(".chat-msg-ai").last().textContent()) ?? "";
    check("[tools] ID inválido se ignora y se registra (sin romper la UI)", warns.length === 1 && (await page.locator(".is-highlighted").count()) === 0 && lastText.includes("[mock]") && !lastText.includes("<tool>"), `warns=${warns.length}`);
  }
  await page.screenshot({ path: `${OUT}/14-chat.png` });
  await page.addScriptTag({ path: AXE_PATH });
  const axeChat = await page.evaluate(async () => {
    const r = await window.axe.run(document.querySelector("#chat-panel"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } });
    return r.violations.map((v) => `${v.id}(${v.nodes.length})`);
  });
  check("[a11y] axe WCAG AA en el chat", axeChat.length === 0, axeChat.join(" | "));
  await page.keyboard.press("Escape");
  check("[chat] Escape cierra y el foco vuelve al botón", (await page.locator("#chat-panel").isHidden()) && (await page.evaluate(() => document.activeElement?.classList.contains("chat-orb"))));
  const api = (text, headers = {}) => page.request.post(`${URL}/api/chat`, { headers, data: { messages: [{ id: "1", role: "user", parts: [{ type: "text", text }] }] } });
  check("[chat] API rechaza mensajes > 500 caracteres", (await api("a".repeat(600))).status() === 400);
  check("[chat] API rechaza otros orígenes", (await api("hi", { origin: "https://evil.example" })).status() === 403);

  // tour guiado (sin modelo)
  await orb.click();
  await page.locator(".chat-tour").click().catch(() => {});
  if (!(await page.locator(".guide-bar.is-tour").count())) await page.evaluate(() => window.dispatchEvent(new Event("portfolio:start-tour")));
  const tourBar = page.locator(".guide-bar.is-tour");
  await tourBar.waitFor();
  const stops = [];
  for (let i = 0; i < 5; i++) {
    await page.waitForTimeout(700);
    stops.push(await page.evaluate(() => document.querySelector(".is-highlighted")?.id ?? ""));
    await tourBar.locator("button.chat-send").click();
  }
  check("[tour] 5 paradas, resalta skills y la prótesis", stops[1] === "skill-llmops" && stops[3] === "project-prosthesis", stops.join(","));
  check("[tour] al terminar se cierra y el foco vuelve al botón", (await tourBar.count()) === 0 && (await page.evaluate(() => document.activeElement?.classList.contains("chat-orb"))));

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
  await page.tap('button[aria-controls="nav-links"]');
  const explore = page.locator('[data-media="prosthesis-3d"]');
  await explore.scrollIntoViewIfNeeded();
  await explore.tap();
  await page.locator('.model-host[data-status="ready"]').waitFor({ timeout: 25000 });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${OUT}/13-model-viewer-mobile.png` });
  const fits = await page.evaluate(() => {
    const r = document.querySelector(".model-host").getBoundingClientRect();
    return r.left >= 0 && r.right <= innerWidth + 1;
  });
  check("[mobile] visor 3D cabe en la pantalla", fits);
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

  // acciones del agente con scroll instantáneo
  await page.evaluate(() => window.dispatchEvent(new Event("portfolio:start-tour")));
  await page.locator(".guide-bar.is-tour button.chat-send").click();
  const yNow = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r(scrollY))));
  await page.waitForTimeout(600);
  check("[reduced] el tour hace scroll instantáneo", yNow > 300 && Math.abs((await page.evaluate(() => scrollY)) - yNow) < 2, `${yNow}`);
  await page.locator(".guide-bar.is-tour").getByRole("button", { name: "Stop" }).click();
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));

  // visor 3D sin autorrotación; el usuario sigue pudiendo rotar con mouse y teclado
  await page.locator('[data-media="prosthesis-3d"]').click();
  const host = page.locator('.model-host[data-status="ready"]');
  await host.waitFor({ timeout: 20000 });
  await page.waitForTimeout(400);
  const shot = async () => page.screenshot({ clip: await host.boundingBox() });
  const a = await shot();
  await page.waitForTimeout(700);
  const b = await shot();
  check("[reduced] visor 3D sin autorrotación", a.equals(b));
  const box = await host.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2 + 30, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(200);
  const c = await shot();
  check("[reduced] arrastrar rota el modelo", !c.equals(b));
  await host.focus();
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  const d = await shot();
  check("[reduced] flechas del teclado rotan el modelo", !d.equals(c));
  await page.keyboard.press("0");
  await page.locator(".model-range").fill("100");
  await page.waitForTimeout(200);
  check("[reduced] vista explosionada cambia el render", !(await shot()).equals(d));
  await page.keyboard.press("Escape");
});

// 4) FPS aproximados del fog cloud (escritorio)
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await page.goto(URL, { waitUntil: "networkidle" });
  // 1 s de calentamiento y la mejor de 3 ventanas de 2 s: en runners compartidos con render por
  // software una sola ventana varía ±10 fps por ruido del sistema, no por el código.
  await page.waitForTimeout(1000);
  const samples = [];
  for (let i = 0; i < 3; i++) {
    samples.push(
      await page.evaluate(
        () =>
          new Promise((res) => {
            let f = 0;
            const t0 = performance.now();
            const tick = () => (++f, performance.now() - t0 < 2000 ? requestAnimationFrame(tick) : res((f * 1000) / (performance.now() - t0)));
            requestAnimationFrame(tick);
          }),
      ),
    );
  }
  const fps = Math.max(...samples);
  // SMOKE_MIN_FPS: 50 por defecto (con GPU local da ~120). La CI usa 40: los runners de GitHub no
  // tienen GPU y, con el MISMO código, midieron entre 46 y 60 fps según la máquina asignada.
  const minFps = Number(process.env.SMOKE_MIN_FPS) || 50;
  check(`[perf] fog cloud ≥ ${minFps} fps (headless)`, fps >= minFps, `${fps.toFixed(1)} fps (muestras ${samples.map((x) => x.toFixed(0)).join("/")})`);
  await ctx.close();
}

// 7) Sprint 7: español, selector de idioma, SEO y 404
{
  const base = URL.replace(/\/$/, "");
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  // sin portada: así se prueba directo el sitio
  await ctx.addInitScript(() => sessionStorage.setItem("cover_entered", "1"));
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto(`${base}/es`, { waitUntil: "networkidle" });
  check("[i18n] /es con <html lang=\"es\">", (await page.getAttribute("html", "lang")) === "es");
  check("[i18n] /es con la interfaz en español", (await page.locator("#skills-title").textContent()) === "Stack técnico" && (await page.locator(".skip-link").textContent()) === "Saltar al contenido");
  check("[i18n] /es con el contenido del perfil en español", ((await page.locator("#top").textContent()) ?? "").includes("Ingeniero mecatrónico"));
  check("[i18n] selector marca el idioma actual", (await page.locator('.lang-switch a[aria-current]').getAttribute("hreflang")) === "es");
  await page.addScriptTag({ path: AXE_PATH });
  const axeEs = await page.evaluate(async () => {
    const r = await window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } });
    return r.violations.map((v) => `${v.id}(${v.nodes.length})`);
  });
  check("[a11y] axe WCAG AA en /es", axeEs.length === 0, axeEs.join(" | "));

  // cambiar de idioma conserva la sección (#hash)
  await page.goto(`${base}/es#projects`, { waitUntil: "networkidle" });
  await page.locator('.lang-switch a[hreflang="en"]').click();
  await page.waitForURL(/\/#projects$/);
  check("[i18n] ES → EN conserva la sección", (await page.getAttribute("html", "lang")) === "en" && page.url().endsWith("/#projects"));

  // SEO
  const head = await page.evaluate(() => ({
    canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href"),
    hreflang: [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map((l) => l.getAttribute("hreflang")).sort().join(","),
    ogImage: document.querySelector('meta[property="og:image"]')?.getAttribute("content"),
    ogW: document.querySelector('meta[property="og:image:width"]')?.getAttribute("content"),
    card: document.querySelector('meta[name="twitter:card"]')?.getAttribute("content"),
    desc: document.querySelector('meta[name="description"]')?.getAttribute("content") ?? "",
    ld: (() => {
      try {
        return JSON.parse(document.querySelector('script[type="application/ld+json"]')?.textContent ?? "")["@type"];
      } catch {
        return null;
      }
    })(),
  }));
  check("[seo] canonical + hreflang en/es/x-default", !!head.canonical && head.hreflang === "en,es,x-default", `${head.canonical} · ${head.hreflang}`);
  check("[seo] description (50–160 caracteres)", head.desc.length >= 50 && head.desc.length <= 160, `${head.desc.length}`);
  check("[seo] JSON-LD Person válido", head.ld === "Person");
  const og = head.ogImage ? await page.request.get(head.ogImage.replace(/^https?:\/\/[^/]+/, base)) : null;
  check("[seo] imagen OG 1200×630 (PNG)", !!og && og.ok() && og.headers()["content-type"] === "image/png" && head.ogW === "1200" && head.card === "summary_large_image");
  const robots = await page.request.get(`${base}/robots.txt`);
  const sitemap = await page.request.get(`${base}/sitemap.xml`);
  check("[seo] robots.txt y sitemap.xml con las dos URLs", robots.ok() && (await robots.text()).includes("Sitemap:") && sitemap.ok() && (await sitemap.text()).includes("/es</loc>"));
  check("[i18n] sin errores de consola", errors.length === 0, errors.join(" | "));

  // 404
  const res = await page.goto(`${base}/no-existe-esta-pagina`);
  check("[404] estado 404 con la página propia", res?.status() === 404 && (await page.locator(".not-found h1").isVisible()));
  await page.locator('.not-found a[hreflang="es"]').click();
  await page.waitForURL(/\/es$/);
  check("[404] el enlace lleva al portafolio", (await page.getAttribute("html", "lang")) === "es");
  await ctx.close();
}

// 8) Sprint 8: modo voz. Chrome headless no tiene micrófono: se simulan SpeechRecognition y speechSynthesis.
{
  const base = URL.replace(/\/$/, "");
  const fakeVoice = (phrase) => {
    sessionStorage.setItem("cover_entered", "1");
    window.__spoken = [];
    class FakeRecognition {
      start() {
        setTimeout(() => {
          this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: phrase.slice(0, 8) } }] });
          setTimeout(() => {
            this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: phrase } }] });
            this.onend?.();
          }, 300);
        }, 100);
      }
      stop() {}
      abort() {}
    }
    window.webkitSpeechRecognition = FakeRecognition;
    window.SpeechRecognition = FakeRecognition;
    const voices = [
      { name: "Voz A", lang: "es-PE", voiceURI: "a", default: true },
      { name: "Voz B", lang: "es-ES", voiceURI: "b", default: false },
    ];
    const synth = {
      getVoices: () => voices,
      addEventListener() {},
      removeEventListener() {},
      cancel() {},
      speak(u) {
        if (u.text.trim()) window.__spoken.push(u.text);
        setTimeout(() => u.onend?.(), 10);
      },
    };
    Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  };

  if (process.env.CHAT_MOCK === "1" || process.argv.includes("--mock")) {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(fakeVoice, "muéstrame la prótesis en 3D");
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    await page.goto(`${base}/es`, { waitUntil: "networkidle" });
    await page.locator(".chat-orb").click();
    const mic = page.locator("[data-mic]");
    await mic.waitFor();
    check("[voz] botón de micrófono con nombre accesible", (await mic.getAttribute("aria-pressed")) === "false" && ((await mic.textContent()) ?? "").includes("Preguntar por voz"));
    await mic.click();
    check("[voz] escuchando: aria-pressed y texto parcial en el campo", (await mic.getAttribute("aria-pressed")) === "true" || (await page.locator("#chat-input").inputValue()) !== "");
    await page.locator(".chat-msg-me").first().waitFor({ timeout: 5000 });
    check("[voz] el dictado se envía como pregunta", ((await page.locator(".chat-msg-me").first().textContent()) ?? "").includes("prótesis en 3D"));
    const opened = await page.locator("dialog[open] .model-host").waitFor({ timeout: 10000 }).then(() => true).catch(() => false);
    check("[voz] la acción funciona por voz (abre el visor 3D)", opened);
    await page.waitForFunction(() => window.__spoken.length > 0, null, { timeout: 5000 }).catch(() => {});
    const spoken = await page.evaluate(() => window.__spoken);
    check("[voz] la respuesta se lee en voz alta por frases", spoken.length >= 1 && spoken.join(" ").includes("[mock]") && !spoken.join(" ").includes("<tool"), `${spoken.length} frases`);
    await page.keyboard.press("Escape");
    check("[voz] lectura activada y selector de voz visible", (await page.locator("[data-voice-toggle]").getAttribute("aria-pressed")) === "true" && (await page.locator("#chat-voice-select option").count()) === 2);
    await page.addScriptTag({ path: AXE_PATH });
    const axeVoice = await page.evaluate(async () => {
      const r = await window.axe.run(document.querySelector("#chat-panel"), { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] } });
      return r.violations.map((v) => `${v.id}(${v.nodes.length})`);
    });
    check("[a11y] axe WCAG AA en el chat con voz", axeVoice.length === 0, axeVoice.join(" | "));
    check("[voz] sin errores de consola", errors.length === 0, errors.join(" | "));
    await ctx.close();
  }

  // Navegador sin Web Speech API (Firefox): sin botones de voz y sin errores
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    sessionStorage.setItem("cover_entered", "1");
    delete window.webkitSpeechRecognition;
    delete window.SpeechRecognition;
    delete window.speechSynthesis;
    delete window.SpeechSynthesisUtterance;
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base, { waitUntil: "networkidle" });
  await page.locator(".chat-orb").click();
  await page.locator("#chat-input").waitFor();
  check("[voz] sin la API: no hay botones de voz", (await page.locator("[data-mic], [data-voice-toggle]").count()) === 0);
  check("[voz] sin la API: sin errores", errors.length === 0, errors.join(" | "));
  await ctx.close();
}

await browser.close();
console.log(results.join("\n"));
process.exit(results.some((r) => r.startsWith("FAIL")) ? 1 : 0);
