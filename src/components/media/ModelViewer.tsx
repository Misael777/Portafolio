"use client";

/**
 * Visor 3D del ensamble (three.js). Este módulo y three.js forman un chunk aparte que solo se
 * descarga al abrir el modelo (ver el `dynamic()` en ProjectDialog.tsx).
 *
 * - Rotar / zoom: mouse, touch (OrbitControls) y teclado (flechas, + / −, 0).
 * - Vista explosionada: cada pieza se aleja del centro del mecanismo en la dirección de su propio centro.
 * - Piezas: resaltar una categoría (los nodos del GLB traen `extras.category`, ver scripts/cad/build_glb.py).
 * - prefers-reduced-motion: sin autorrotación ni transiciones (la interacción del usuario sigue).
 * - Render bajo demanda: solo se dibuja cuando algo cambia.
 */
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { ModelItem } from "@/lib/media";
import type { Locale } from "@/lib/profile";

export type ModelLabels = Record<"hint" | "exploded" | "torso" | "reset" | "parts" | "loading" | "error", string>;

type Api = {
  setExplode: (t: number) => void;
  setTorso: (on: boolean) => void;
  setHighlight: (category: string | null) => void;
  reset: () => void;
  nudge: (dTheta: number, dPhi: number, zoom: number) => void;
};

const HIGHLIGHT = new THREE.Color("#38bdf8");

export default function ModelViewer({ item, locale, labels, poster }: { item: ModelItem; locale: Locale; labels: ModelLabels; poster: React.ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const api = useRef<Api | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [progress, setProgress] = useState(0);
  const [explode, setExplode] = useState(0);
  const [torso, setTorso] = useState(true);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      queueMicrotask(() => setStatus("error")); // sin WebGL: queda el póster
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.85;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.className = "model-canvas";
    host.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envMap;
    scene.environmentIntensity = 0.55;
    const key = new THREE.DirectionalLight("#ffffff", 1.2);
    key.position.set(2, 3, 2);
    scene.add(key);

    const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 50);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !reduced;
    controls.dampingFactor = 0.08;
    controls.autoRotate = !reduced;
    controls.autoRotateSpeed = 0.7;

    let needsRender = true;
    let disposed = false;
    let frame = 0;
    const invalidate = () => (needsRender = true);
    controls.addEventListener("change", invalidate);
    controls.addEventListener("start", () => (controls.autoRotate = false));

    const resize = () => {
      const { clientWidth: w, clientHeight: h } = host;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      invalidate();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    resize();

    // estado de la explosión (se anima hacia el objetivo)
    let explodeNow = 0;
    let explodeTarget = 0;
    const movers: { node: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3 }[] = [];
    const byCategory = new Map<string, THREE.Mesh[]>();
    const home = { target: new THREE.Vector3(), position: new THREE.Vector3() };

    const loop = () => {
      frame = requestAnimationFrame(loop);
      if (explodeNow !== explodeTarget) {
        explodeNow = reduced ? explodeTarget : explodeNow + (explodeTarget - explodeNow) * 0.14;
        if (Math.abs(explodeTarget - explodeNow) < 0.001) explodeNow = explodeTarget;
        for (const m of movers) m.node.position.lerpVectors(m.from, m.to, explodeNow);
        invalidate();
      }
      controls.update();
      if (needsRender) {
        needsRender = false;
        renderer.render(scene, camera);
      }
    };

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader
      .loadAsync(item.src, (e) => e.total && setProgress(Math.round((e.loaded / e.total) * 100)))
      .then((gltf) => {
        if (disposed) return;
        const root = gltf.scene;
        scene.add(root);
        root.updateMatrixWorld(true);

        const meshes: THREE.Mesh[] = [];
        root.traverse((o) => {
          if (!(o as THREE.Mesh).isMesh) return;
          const mesh = o as THREE.Mesh;
          const category = String(mesh.userData.category ?? "base");
          meshes.push(mesh);
          byCategory.set(category, [...(byCategory.get(category) ?? []), mesh]);
          const mat = mesh.material as THREE.MeshStandardMaterial;
          if (category === "body") {
            // torso: contexto discreto que no tapa el mecanismo
            mat.depthWrite = false;
            mat.opacity = 0.1;
            mat.roughness = 1;
            mat.envMapIntensity = 0.2;
            mesh.renderOrder = 1;
          }
        });

        // encuadre: el mecanismo (sin el torso), visto como en el póster
        const box = new THREE.Box3();
        for (const m of meshes) if (m.userData.category !== "body") box.expandByObject(m);
        const mech = new THREE.Box3();
        for (const m of meshes) if (!["body", "arm"].includes(m.userData.category)) mech.expandByObject(m);
        const mechCenter = mech.getCenter(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3()).lerp(mechCenter, 0.6);
        const size = box.getSize(new THREE.Vector3()).length();
        const dist = (size / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)))) * 0.8;
        home.target.copy(center);
        home.position.copy(center).add(new THREE.Vector3(0.75, 0.35, 1.25).normalize().multiplyScalar(dist));
        camera.position.copy(home.position);
        camera.near = size / 100;
        camera.far = size * 20;
        camera.updateProjectionMatrix();
        controls.target.copy(center);
        controls.minDistance = size * 0.3;
        controls.maxDistance = size * 4;

        // vista explosionada: cada pieza se aleja del centro del mecanismo
        const spread = mech.getSize(new THREE.Vector3()).length();
        for (const m of meshes) {
          const cat = m.userData.category;
          if (cat === "body") continue;
          const c = new THREE.Box3().setFromObject(m).getCenter(new THREE.Vector3());
          const dir = c.clone().sub(mechCenter);
          const len = dir.length();
          dir.normalize().multiplyScalar((cat === "arm" ? 0.25 : 0.5) * len + spread * 0.05);
          const parent = m.parent!;
          const worldPos = m.getWorldPosition(new THREE.Vector3());
          const to = parent.worldToLocal(worldPos.add(dir));
          movers.push({ node: m, from: m.position.clone(), to });
        }

        const reset = () => {
          controls.target.copy(home.target);
          camera.position.copy(home.position);
          controls.update();
          invalidate();
        };
        api.current = {
          setExplode: (t) => {
            explodeTarget = t;
          },
          setTorso: (on) => {
            for (const m of byCategory.get("body") ?? []) m.visible = on;
            invalidate();
          },
          // resaltar = la categoría elegida brilla y el resto del mecanismo se atenúa
          setHighlight: (category) => {
            for (const [cat, list] of byCategory) {
              if (cat === "body") continue;
              const mat = list[0].material as THREE.MeshStandardMaterial;
              const dim = category !== null && cat !== category;
              mat.emissive.copy(cat === category ? HIGHLIGHT : new THREE.Color(0));
              mat.emissiveIntensity = cat === category ? 0.35 : 0;
              mat.transparent = dim;
              mat.opacity = dim ? 0.15 : 1;
              mat.depthWrite = !dim;
              mat.needsUpdate = true;
            }
            invalidate();
          },
          reset,
          nudge: (dTheta, dPhi, zoom) => {
            controls.autoRotate = false;
            const offset = camera.position.clone().sub(controls.target);
            const s = new THREE.Spherical().setFromVector3(offset);
            s.theta += dTheta;
            s.phi = THREE.MathUtils.clamp(s.phi + dPhi, 0.05, Math.PI - 0.05);
            s.radius = THREE.MathUtils.clamp(s.radius * zoom, controls.minDistance, controls.maxDistance);
            camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(s));
            camera.lookAt(controls.target);
            invalidate();
          },
        };
        setStatus("ready");
        invalidate();
      })
      .catch(() => !disposed && setStatus("error"));

    loop();

    return () => {
      disposed = true;
      api.current = null;
      cancelAnimationFrame(frame);
      ro.disconnect();
      controls.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
      });
      envMap.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [item.src]);

  // cuerpos con llaves: un efecto no debe devolver nada que no sea una función de limpieza
  useEffect(() => {
    api.current?.setExplode(explode);
  }, [explode, status]);
  useEffect(() => {
    api.current?.setTorso(torso);
  }, [torso, status]);
  useEffect(() => {
    api.current?.setHighlight(hovered ?? selected);
  }, [hovered, selected, status]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const a = api.current;
    if (!a) return;
    const step = Math.PI / 18;
    const actions: Record<string, () => void> = {
      ArrowLeft: () => a.nudge(-step, 0, 1),
      ArrowRight: () => a.nudge(step, 0, 1),
      ArrowUp: () => a.nudge(0, -step, 1),
      ArrowDown: () => a.nudge(0, step, 1),
      "+": () => a.nudge(0, 0, 0.85),
      "=": () => a.nudge(0, 0, 0.85),
      "-": () => a.nudge(0, 0, 1.18),
      "0": () => a.reset(),
    };
    const run = actions[e.key];
    if (!run) return;
    e.preventDefault();
    e.stopPropagation(); // que la galería no cambie de elemento con las flechas
    run();
  };

  const active = item.parts.find((p) => p.category === (hovered ?? selected));
  const hintId = `${item.id}-hint`;

  return (
    <div className="model-viewer">
      <div
        ref={hostRef}
        className="model-host"
        data-status={status}
        tabIndex={0}
        role="application"
        aria-roledescription={locale === "es" ? "visor 3D" : "3D viewer"}
        aria-label={item.alt[locale]}
        aria-describedby={hintId}
        onKeyDown={onKeyDown}
      >
        {poster}
        {status === "loading" && (
          <p className="model-status" role="status">
            {labels.loading} {progress > 0 && <span className="font-mono">{progress}%</span>}
          </p>
        )}
        {status === "error" && (
          <p className="model-status" role="status">
            {labels.error}
          </p>
        )}
      </div>

      <div className="model-toolbar">
        <p id={hintId} className="text-xs text-muted">
          {labels.hint}
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <label className="flex items-center gap-3 text-sm text-fg">
            {labels.exploded}
            <input
              type="range"
              min={0}
              max={100}
              value={Math.round(explode * 100)}
              onChange={(e) => setExplode(Number(e.target.value) / 100)}
              disabled={status !== "ready"}
              className="model-range"
            />
          </label>
          <button type="button" className="chip model-chip" aria-pressed={torso} onClick={() => setTorso((v) => !v)} disabled={status !== "ready"}>
            {labels.torso}
          </button>
          <button type="button" className="chip model-chip" onClick={() => api.current?.reset()} disabled={status !== "ready"}>
            {labels.reset}
          </button>
        </div>
        <div>
          <h3 className="ps-label">{labels.parts}</h3>
          <ul className="flex flex-wrap gap-2">
            {item.parts.map((p) => (
              <li key={p.category}>
                <button
                  type="button"
                  className="chip model-chip"
                  aria-pressed={selected === p.category}
                  onClick={() => setSelected((s) => (s === p.category ? null : p.category))}
                  onPointerEnter={() => setHovered(p.category)}
                  onPointerLeave={() => setHovered(null)}
                  disabled={status !== "ready"}
                >
                  {p.label[locale]}
                </button>
              </li>
            ))}
          </ul>
          <p className="mt-2 min-h-[1.5em] text-sm text-[#b7c3d4]" aria-live="polite">
            {active?.detail[locale]}
          </p>
        </div>
      </div>
    </div>
  );
}
