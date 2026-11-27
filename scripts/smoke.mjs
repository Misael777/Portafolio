// Smoke test en navegador real (Chrome instalado, sin descargar navegadores).
// Uso: npm run build && npm start (en otra terminal)  →  node scripts/smoke.mjs [url] [outDir]
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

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

// 1) Escritorio, movimiento normal
await run("desktop", { viewport: { width: 1440, height: 900 } }, async (page) => {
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

  await page.reload({ waitUntil: "networkidle" });
  check("[desktop] al recargar no reaparece el cover", (await page.locator("[data-cover]").count()) === 0 || !(await page.locator("[data-cover]").isVisible()));
});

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
