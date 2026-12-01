// Optimiza la media del portafolio y genera src/content/media.json.
//
//   public/media/raw/<proyecto>/*      ← originales (NO se suben a git)
//   public/media/<proyecto>/*          → versiones web (sí se suben)
//   src/content/media.json             → manifiesto que lee la web
//
// Imágenes (png/jpg/jpeg/webp/gif) → WebP a 1600 y 800 px de ancho (sin agrandar).
// Videos (mp4/mov/webm/mkv/avi)     → MP4 H.264 ≤1280 px, faststart + póster WebP.
// Textos alternativos y orden opcionales en raw/<proyecto>/captions.json:
//   { "dashboard.png": { "en": "Finance dashboard", "es": "Panel de finanzas" }, ... }
// El orden es alfabético: usa prefijos 01-, 02-… para controlarlo. El primero es la portada.
//
// Uso: npm run media            (incremental: solo procesa lo que cambió)
//      npm run media -- --force (rehace todo)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import sharp from "sharp";

const ROOT = resolve(import.meta.dirname, "..");
const RAW = join(ROOT, "public/media/raw");
const OUT = join(ROOT, "public/media");
const MANIFEST = join(ROOT, "src/content/media.json");
const FORCE = process.argv.includes("--force");

const IMG = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);
const VID = new Set([".mp4", ".mov", ".webm", ".mkv", ".avi"]);
const WIDTHS = [1600, 800];
const MAX_VIDEO_SECONDS = 120;
const BUDGET_MB = 40;

const ffmpegBin = (name) => {
  for (const c of [process.env.FFMPEG_DIR && join(process.env.FFMPEG_DIR, name), `C:/ffmpeg/bin/${name}.exe`, name]) {
    if (!c) continue;
    try {
      execFileSync(c, ["-version"], { stdio: "ignore" });
      return c;
    } catch {}
  }
  return null;
};
const FFMPEG = ffmpegBin("ffmpeg");
const FFPROBE = ffmpegBin("ffprobe");

const slugify = (s) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
const humanize = (file) => basename(file, extname(file)).replace(/^\d+[-_ ]*/, "").replace(/[-_]+/g, " ").trim();
const fresh = (out, src) => !FORCE && existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs;
const mb = (bytes) => (bytes / 1048576).toFixed(2);

if (!existsSync(RAW)) mkdirSync(RAW, { recursive: true });
const manifest = {};
const warnings = [];
let totalBytes = 0;

// Proyectos bajo NDA: no se procesan, salvo los marcados con mediaCleared (material revisado a mano). Todo lo que está en public/ se puede descargar por URL,
// así que ocultarlo en la interfaz no basta: no debe existir en public/media/.
const profile = JSON.parse(readFileSync(join(ROOT, "src/content/profile.json"), "utf8"));
const NDA = new Set(profile.projects.filter((p) => p.nda && !p.mediaCleared).map((p) => p.id));
const KNOWN = new Set(profile.projects.map((p) => p.id));
for (const id of NDA) rmSync(join(OUT, id), { recursive: true, force: true });

for (const project of readdirSync(RAW).filter((d) => statSync(join(RAW, d)).isDirectory()).sort()) {
  if (!/^[a-z0-9-]+$/.test(project)) {
    warnings.push(`Carpeta "${project}" ignorada: usa minúsculas y guiones (el id del proyecto).`);
    continue;
  }
  if (NDA.has(project)) {
    warnings.push(`Carpeta "${project}" ignorada: el proyecto está bajo NDA y no puede publicar media.`);
    continue;
  }
  if (!KNOWN.has(project)) {
    warnings.push(`Carpeta "${project}" ignorada: no hay un proyecto con ese id en profile.json.`);
    continue;
  }
  const srcDir = join(RAW, project);
  const outDir = join(OUT, project);
  mkdirSync(outDir, { recursive: true });
  const captionsPath = join(srcDir, "captions.json");
  const captions = existsSync(captionsPath) ? JSON.parse(readFileSync(captionsPath, "utf8")) : {};
  const produced = new Set();
  const items = [];

  for (const file of readdirSync(srcDir).sort()) {
    if (file === "captions.json" || file.toLowerCase().endsWith(".vtt")) continue; // los .vtt se toman junto a su video
    const src = join(srcDir, file);
    const ext = extname(file).toLowerCase();
    const slug = slugify(basename(file, ext));
    const alt = captions[file] ?? { en: humanize(file), es: humanize(file) };
    if (!captions[file] && (IMG.has(ext) || VID.has(ext))) warnings.push(`${project}/${file}: sin texto alternativo en captions.json (se usa el nombre).`);

    if (IMG.has(ext)) {
      const meta = await sharp(src).metadata();
      const variants = [];
      // anchos sin agrandar y sin duplicados (una imagen de 900 px solo genera 1 archivo de 900 + 1 de 800)
      const widths = [...new Set(WIDTHS.map((w) => Math.min(w, meta.width)))];
      for (const width of widths) {
        const name = `${slug}-${width}.webp`;
        const out = join(outDir, name);
        if (!fresh(out, src)) await sharp(src).rotate().resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toFile(out);
        produced.add(name);
        variants.push({ src: `/media/${project}/${name}`, width });
        totalBytes += statSync(out).size;
      }
      const height = Math.round((meta.height * variants[0].width) / meta.width);
      items.push({ id: slug, type: "image", src: variants[0].src, width: variants[0].width, height, srcSet: variants, alt });
      console.log(`img  ${project}/${file}`);
    } else if (VID.has(ext)) {
      if (!FFMPEG || !FFPROBE) {
        warnings.push(`${project}/${file}: ffmpeg no encontrado, video omitido (define FFMPEG_DIR).`);
        continue;
      }
      const name = `${slug}.mp4`;
      const poster = `${slug}-poster.webp`;
      const out = join(outDir, name);
      const posterOut = join(outDir, poster);
      const probe = JSON.parse(
        execFileSync(FFPROBE, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", src]).toString(),
      );
      const duration = Number(probe.format.duration);
      if (duration > MAX_VIDEO_SECONDS) warnings.push(`${project}/${file}: dura ${Math.round(duration)} s (> ${MAX_VIDEO_SECONDS} s). Mejor súbelo a YouTube/Vimeo.`);
      if (!fresh(out, src)) {
        execFileSync(FFMPEG, [
          "-y", "-loglevel", "error", "-i", src,
          "-vf", "scale='min(1280,iw)':-2", "-c:v", "libx264", "-preset", "slow", "-crf", "28", "-pix_fmt", "yuv420p",
          "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", out,
        ]);
      }
      if (!fresh(posterOut, src)) {
        const tmp = join(outDir, `${slug}-poster.tmp.png`);
        execFileSync(FFMPEG, ["-y", "-loglevel", "error", "-ss", String(Math.min(1, duration / 2)), "-i", src, "-frames:v", "1", tmp]);
        await sharp(tmp).resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 78 }).toFile(posterOut);
        rmSync(tmp);
      }
      produced.add(name).add(poster);
      const outProbe = JSON.parse(execFileSync(FFPROBE, ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "json", out]).toString());
      const { width, height } = outProbe.streams[0];
      const size = statSync(out).size;
      totalBytes += size + statSync(posterOut).size;
      // Subtítulos (WCAG 1.2.2): <video>.en.vtt / <video>.es.vtt junto al original → se copian tal cual.
      const tracks = {};
      for (const lang of ["en", "es"]) {
        const vtt = join(srcDir, `${basename(file, extname(file))}.${lang}.vtt`);
        if (!existsSync(vtt)) continue;
        if (!readFileSync(vtt, "utf8").startsWith("WEBVTT")) {
          warnings.push(`${project}/${basename(vtt)}: no empieza con "WEBVTT", ignorado.`);
          continue;
        }
        const vttName = `${slug}.${lang}.vtt`;
        writeFileSync(join(outDir, vttName), readFileSync(vtt));
        produced.add(vttName);
        tracks[lang] = `/media/${project}/${vttName}`;
      }
      if (!Object.keys(tracks).length) warnings.push(`${project}/${file}: sin subtítulos (.en.vtt / .es.vtt). Si tiene narración, agrégalos.`);
      if (size > 8 * 1048576) warnings.push(`${project}/${file}: ${mb(size)} MB tras optimizar. Considera recortarlo o usar YouTube.`);
      items.push({ id: slug, type: "video", src: `/media/${project}/${name}`, poster: `/media/${project}/${poster}`, width, height, duration: Math.round(duration), alt, ...(Object.keys(tracks).length ? { tracks } : {}) });
      console.log(`vid  ${project}/${file}  (${Math.round(duration)} s, ${mb(size)} MB)`);
    } else {
      warnings.push(`${project}/${file}: tipo no soportado, ignorado.`);
    }
  }

  // limpia salidas huérfanas (originales borrados o renombrados)
  for (const f of readdirSync(outDir)) if (!produced.has(f)) rmSync(join(outDir, f));
  if (items.length) manifest[project] = items;
}

writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log(`\nmedia.json: ${Object.keys(manifest).length} proyectos, ${Object.values(manifest).flat().length} archivos, ${mb(totalBytes)} MB publicados`);
if (totalBytes > BUDGET_MB * 1048576) warnings.push(`Total ${mb(totalBytes)} MB supera el presupuesto de ${BUDGET_MB} MB.`);
for (const w of warnings) console.warn(`⚠  ${w}`);
