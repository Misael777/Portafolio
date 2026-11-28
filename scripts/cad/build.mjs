// Conversión CAD completa de la prótesis: STEP -> STL (FreeCAD) -> GLB ensamblado (Blender)
// -> GLB optimizado (gltf-transform: meshopt + cuantización) en public/models/.
//
//   npm run cad
//
// Variables opcionales: CAD_SRC (carpeta MATLAB de PROTESIS_SHOULDER), FREECAD_CMD, BLENDER.
// Todo es software libre y corre en local; en CI no se ejecuta (el GLB final sí se sube a git).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import sharp from "sharp";

const ROOT = resolve(import.meta.dirname, "../..");
const SRC = process.env.CAD_SRC ?? "C:/Users/linar/Documents/Trabajo/PROTESIS_SHOULDER/MATLAB";
const FREECAD = process.env.FREECAD_CMD ?? "C:/Program Files/FreeCAD 1.1/bin/freecadcmd.exe";
const BLENDER = process.env.BLENDER ?? "C:/Program Files/Blender Foundation/Blender 5.2/blender.exe";
const TMP = join(ROOT, "scripts/cad/out");
const STL = join(TMP, "stl");
const RAW_GLB = join(TMP, "prosthesis.raw.glb");
const OUT = join(ROOT, "public/models/prosthesis.glb");
const BUDGET_KB = 1500;

for (const [what, p] of [["CAD_SRC", join(SRC, "ModeloFinal.xml")], ["FREECAD_CMD", FREECAD], ["BLENDER", BLENDER]]) {
  if (!existsSync(p)) {
    console.error(`No encuentro ${p}. Define ${what}.`);
    process.exit(1);
  }
}
mkdirSync(STL, { recursive: true });
mkdirSync(join(ROOT, "public/models"), { recursive: true });

const run = (label, cmd, args, env = {}) => {
  console.log(`\n▶ ${label}`);
  execFileSync(cmd, args, { stdio: ["ignore", "inherit", "inherit"], env: { ...process.env, ...env } });
};

run("FreeCAD: STEP -> STL", FREECAD, [join(ROOT, "scripts/cad/step_to_mesh.py")], { CAD_SRC: SRC, CAD_OUT: STL });
run("Blender: ensamble -> GLB", BLENDER, [
  "-b", "--factory-startup", "-P", join(ROOT, "scripts/cad/build_glb.py"), "--",
  join(SRC, "ModeloFinal.xml"), STL, RAW_GLB, join(TMP, "poster.png"),
]);
// meshopt sin simplificar (las piezas ya vienen con el teselado justo) + cuantización + dedup.
// --instance false: los nodos de cada pieza deben seguir siendo nodos para la vista explosionada.
// npx se invoca a través de node: en Windows execFile no puede lanzar npx.cmd directamente.
const NPX = [join(dirname(process.execPath), "node_modules/npm/bin/npx-cli.js"), join(dirname(process.execPath), "../lib/node_modules/npm/bin/npx-cli.js")].find(existsSync);
run("gltf-transform: optimize", process.execPath, [
  NPX, "--yes", "@gltf-transform/cli@4.5.1", "optimize", RAW_GLB, OUT,
  "--compress", "meshopt", "--simplify", "false", "--instance", "false",
  "--texture-compress", "false", "--flatten", "false", "--join", "false", "--palette", "false",
], {});

// Póster: portada de la tarjeta, miniatura de la galería y respaldo sin WebGL.
for (const width of [1600, 800]) {
  await sharp(join(TMP, "poster.png")).resize({ width }).webp({ quality: 82, alphaQuality: 90 }).toFile(join(ROOT, `public/models/prosthesis-poster-${width}.webp`));
}

const kb = Math.round(statSync(OUT).size / 1024);
console.log(`\n✔ ${OUT} — ${kb} KB + póster public/models/prosthesis-poster-{1600,800}.webp`);
if (kb > BUDGET_KB) console.warn(`⚠  Supera el presupuesto de ${BUDGET_KB} KB.`);
